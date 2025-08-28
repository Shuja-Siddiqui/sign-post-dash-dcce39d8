import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { stateCodes, countyFips, zipCodes } = await req.json();
    console.log('Request received:', { stateCodes, countyFips, zipCodes });

    const results = {
      states: [],
      counties: [],
      zipCodes: []
    };

    // Fetch counties for state codes using real Census Bureau API
    if (stateCodes && stateCodes.length > 0) {
      for (const stateCode of stateCodes) {
        console.log(`Fetching counties for state: ${stateCode}`);
        const counties = await getCountiesFromCensusAPI(stateCode);
        console.log(`Found ${counties.length} counties for ${stateCode}`);
        results.counties.push(...counties);
      }
    }


    console.log('Final results:', {
      states: results.states.length,
      counties: results.counties.length,
      zipCodes: results.zipCodes.length
    });

    return new Response(
      JSON.stringify(results),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Main error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
})

// Get counties for a state from Census Bureau API
async function getCountiesFromCensusAPI(stateCode: string) {
  console.log(`Getting counties for state: ${stateCode}`);
  
  // State FIPS mapping
  const stateFipsMap: { [key: string]: string } = {
    'AL': '01', 'AK': '02', 'AZ': '04', 'AR': '05', 'CA': '06', 'CO': '08', 'CT': '09', 'DE': '10',
    'FL': '12', 'GA': '13', 'HI': '15', 'ID': '16', 'IL': '17', 'IN': '18', 'IA': '19', 'KS': '20',
    'KY': '21', 'LA': '22', 'ME': '23', 'MD': '24', 'MA': '25', 'MI': '26', 'MN': '27', 'MS': '28',
    'MO': '29', 'MT': '30', 'NE': '31', 'NV': '32', 'NH': '33', 'NJ': '34', 'NM': '35', 'NY': '36',
    'NC': '37', 'ND': '38', 'OH': '39', 'OK': '40', 'OR': '41', 'PA': '42', 'RI': '44', 'SC': '45',
    'SD': '46', 'TN': '47', 'TX': '48', 'UT': '49', 'VT': '50', 'VA': '51', 'WA': '53', 'WV': '54',
    'WI': '55', 'WY': '56'
  };

  const stateFips = stateFipsMap[stateCode];
  if (!stateFips) {
    console.log(`Unknown state code: ${stateCode}`);
    return [];
  }

  // Try Census Bureau TIGERweb service for county boundaries
  try {
    const url = `https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/1/query?where=STATE='${stateFips}'&outFields=*&outSR=4326&f=geojson`;
    console.log(`Fetching from TIGERweb: ${url}`);
    
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'SupabaseEdgeFunction/1.0'
      }
    });

    if (!response.ok) {
      throw new Error(`TIGERweb failed with status: ${response.status}`);
    }

    const data = await response.json();
    console.log(`TIGERweb response: ${data.features ? data.features.length : 0} counties`);

    if (data.features && data.features.length > 0) {
      return data.features;
    }
  } catch (error) {
    console.log(`TIGERweb failed: ${error.message}`);
  }

  // Fallback to Census Data API
  try {
    const url = `https://api.census.gov/data/2020/dec/pl?get=NAME&for=county:*&in=state:${stateFips}`;
    console.log(`Fallback to Census API: ${url}`);
    
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'SupabaseEdgeFunction/1.0'
      }
    });

    if (!response.ok) {
      throw new Error(`Census API failed with status: ${response.status}`);
    }

    const data = await response.json();
    console.log(`Census API response: ${data.length - 1} counties`);

    if (data && data.length > 1) {
      // Convert to GeoJSON format
      return data.slice(1).map((row: any[]) => ({
        type: "Feature",
        properties: {
          NAME: row[0].split(', ')[0],
          GEOID: row[1] + row[2],
          STATE: row[1],
          COUNTY: row[2]
        },
        geometry: null // No geometry from this API
      }));
    }
  } catch (error) {
    console.log(`Census API failed: ${error.message}`);
  }

  return [];
}
