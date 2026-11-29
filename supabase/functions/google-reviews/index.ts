import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2.119.2/cors";
import { allowGlobalBudget } from "../_shared/publicRateLimit.ts";
import { isCronCall, staffUserId } from "../_shared/cronAuth.ts";

const CACHE_TTL_MINUTES = 7 * 24 * 60; // Cache for 7 days

// Allowlist of SLT location Place IDs — prevents abuse of our Google Places
// API quota for arbitrary lookups.
const ALLOWED_PLACE_IDS = new Set<string>([
  "ChIJRyajcmSxuEcRAHvlWgXfF5c", // Krefeld
  "ChIJf2ituEblvkcRUGua8HYhHCA", // Bonn
]);

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { placeId, verify, forceRefresh } = await req.json();

    if (!placeId || typeof placeId !== "string") {
      return new Response(JSON.stringify({ error: 'placeId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!ALLOWED_PLACE_IDS.has(placeId)) {
      return new Response(JSON.stringify({ error: 'Place ID not allowed' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const json = { ...corsHeaders, 'Content-Type': 'application/json' };

    // Public callers only ever read the cache. Spending Google quota (verify or
    // refresh) requires the internal schedule or a signed-in admin; the daily
    // budget below is an extra cost ceiling, never the authorization.
    const wantsPaidCall = verify === true || forceRefresh === true;
    const privileged = wantsPaidCall
      && ((await isCronCall(req, supabase)) || (await staffUserId(req, supabase, true)) !== null);
    if (wantsPaidCall && !privileged) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: json });
    }

    // Verification mode: resolve the Place ID to its business name/address
    // (no cache, no reviews) so we can confirm the ID belongs to our location.
    if (verify === true) {
      if (!(await allowGlobalBudget("google-reviews-verify", 10))) {
        return new Response(JSON.stringify({ error: 'Too many requests' }), { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const apiKeyV = Deno.env.get('GOOGLE_PLACES_API_KEY');
      if (!apiKeyV) throw new Error('GOOGLE_PLACES_API_KEY is not configured');
      const res = await fetch(
        `https://places.googleapis.com/v1/places/${placeId}?languageCode=de`,
        { headers: { 'X-Goog-Api-Key': apiKeyV, 'X-Goog-FieldMask': 'displayName,formattedAddress,rating,userRatingCount,googleMapsUri' } },
      );
      const body = await res.text();
      return new Response(body, {
        status: res.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check cache first
    const { data: cached } = await supabase
      .from('google_reviews_cache')
      .select('*')
      .eq('place_id', placeId)
      .maybeSingle();

    const cachedBody = cached
      ? JSON.stringify({ rating: cached.rating, totalReviews: cached.total_reviews, reviews: cached.reviews })
      : null;

    if (!privileged) {
      // Public read: serve the cache as-is (stale included); never call Google.
      if (cachedBody) return new Response(cachedBody, { headers: json });
      return new Response(JSON.stringify({ error: 'No cached reviews' }), { status: 404, headers: json });
    }

    if (cached && forceRefresh !== true) {
      const fetchedAt = new Date(cached.fetched_at).getTime();
      const now = Date.now();
      const ageMinutes = (now - fetchedAt) / 1000 / 60;

      if (ageMinutes < CACHE_TTL_MINUTES) {
        console.log(`Cache hit for ${placeId} (age: ${Math.round(ageMinutes)}min)`);
        return new Response(JSON.stringify({
          rating: cached.rating,
          totalReviews: cached.total_reviews,
          reviews: cached.reviews,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Cache miss or stale — fetch from Google
    console.log(`Cache miss for ${placeId}, fetching from Google API`);

    if (!(await allowGlobalBudget("google-reviews-refresh", 20))) {
      if (cached) {
        return new Response(JSON.stringify({ rating: cached.rating, totalReviews: cached.total_reviews, reviews: cached.reviews }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ error: 'Too many requests' }), { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const apiKey = Deno.env.get('GOOGLE_PLACES_API_KEY');
    if (!apiKey) {
      throw new Error('GOOGLE_PLACES_API_KEY is not configured');
    }

    const url = `https://places.googleapis.com/v1/places/${placeId}?fields=rating,userRatingCount,reviews&languageCode=de&key=${apiKey}`;
    
    const response = await fetch(url, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'rating,userRatingCount,reviews',
        'X-Goog-Reviews-Sort': 'NEWEST',
      },
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`Google Places API error [${response.status}]:`, errorBody);
      
      // If API fails but we have stale cache, return stale data
      if (cached) {
        console.log('Returning stale cache due to API error');
        return new Response(JSON.stringify({
          rating: cached.rating,
          totalReviews: cached.total_reviews,
          reviews: cached.reviews,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      throw new Error(`Google Places API failed [${response.status}]: ${errorBody}`);
    }

    const data = await response.json();

    const reviews = (data.reviews || [])
      .map((review: any) => ({
        authorName: review.authorAttribution?.displayName || 'Anonym',
        authorPhoto: review.authorAttribution?.photoUri || null,
        rating: review.rating || 0,
        text: review.text?.text || '',
        relativeTime: review.relativePublishTimeDescription || '',
        publishTime: review.publishTime || '',
      }))
      .sort((a: any, b: any) => new Date(b.publishTime).getTime() - new Date(a.publishTime).getTime())
      .slice(0, 5);

    const result = {
      rating: data.rating || 0,
      totalReviews: data.userRatingCount || 0,
      reviews,
    };

    // Upsert cache
    await supabase
      .from('google_reviews_cache')
      .upsert({
        place_id: placeId,
        rating: result.rating,
        total_reviews: result.totalReviews,
        reviews: result.reviews,
        fetched_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'place_id' });

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error fetching Google reviews:', error);
    return new Response(JSON.stringify({ 
      error: 'Reviews unavailable'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
