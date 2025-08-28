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
    console.log('=== TESTING CENSUS BUREAU API FOR MIAMI-DADE ZIP CODES ===');
    
    const results = {
      tests: [],
      totalFound: 0,
      zipCodes: []
    };

    // Test 1: Direct ZCTA 2020 query for Miami ZIP codes (330-334 range)
    console.log('Test 1: ZCTA 2020 - Miami ZIP codes (330-334)');
    
    const miamiRanges = ['330', '331', '332', '333', '334'];
    
    for (const range of miamiRanges) {
      try {
        const url = `https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/ZCTA520/MapServer/0/query?where=ZCTA5CE20 LIKE '${range}%'&outFields=ZCTA5CE20,GEOID20&returnGeometry=false&outSR=4326&f=json`;
        console.log(`Testing ${range}xx range: ${url}`);
        
        const response = await fetch(url);
        console.log(`Response status for ${range}xx: ${response.status}`);
        
        if (response.ok) {
          const data = await response.json();
          const count = data.features ? data.features.length : 0;
          console.log(`Found ${count} ZIP codes for ${range}xx range`);
          
          if (data.features && data.features.length > 0) {
            const zips = data.features.map((f: any) => f.attributes.ZCTA5CE20);
            console.log(`${range}xx ZIPs: ${zips.join(', ')}`);
            results.zipCodes.push(...zips);
            results.totalFound += count;
          }
          
          results.tests.push({
            test: `ZCTA 2020 - ${range}xx`,
            status: response.status,
            count: count,
            success: count > 0
          });
        }
      } catch (error) {
        console.log(`Error testing ${range}xx: ${error.message}`);
        results.tests.push({
          test: `ZCTA 2020 - ${range}xx`,
          status: 'error',
          error: error.message,
          success: false
        });
      }
    }

    // Test 2: Census Data API for Miami-Dade County (FIPS 12086)
    console.log('Test 2: Census Data API - Miami-Dade County');
    
    const censusApis = [
      'https://api.census.gov/data/2020/dec/pl?get=NAME&for=zip%20code%20tabulation%20area:*&in=county:086%20state:12',
      'https://api.census.gov/data/2019/acs/acs5?get=NAME&for=zip%20code%20tabulation%20area:*&in=county:086%20state:12',
      'https://api.census.gov/data/2010/dec/sf1?get=NAME&for=zip%20code%20tabulation%20area:*&in=county:086%20state:12'
    ];

    for (const apiUrl of censusApis) {
      try {
        console.log(`Testing Census API: ${apiUrl}`);
        
        const response = await fetch(apiUrl);
        console.log(`Census API response status: ${response.status}`);
        
        if (response.ok) {
          const data = await response.json();
          const count = data && data.length > 1 ? data.length - 1 : 0; // First row is headers
          console.log(`Census API found ${count} ZIP codes`);
          
          if (data && data.length > 1) {
            const zips = data.slice(1).map((row: any[]) => row[row.length - 1]);
            console.log(`Census API ZIPs: ${zips.slice(0, 10).join(', ')}${zips.length > 10 ? '...' : ''}`);
          }
          
          results.tests.push({
            test: `Census API - ${apiUrl.includes('2020') ? '2020' : apiUrl.includes('2019') ? '2019' : '2010'}`,
            status: response.status,
            count: count,
            success: count > 0
          });
        }
      } catch (error) {
        console.log(`Census API error: ${error.message}`);
        results.tests.push({
          test: `Census API - ${apiUrl}`,
          status: 'error',
          error: error.message,
          success: false
        });
      }
    }

    // Test 3: Direct ZCTA query with spatial filter for Miami-Dade bounding box
    console.log('Test 3: Spatial ZCTA query for Miami-Dade area');
    
    try {
      // Miami-Dade approximate bounding box
      const bbox = {
        xmin: -80.87,
        ymin: 25.23,
        xmax: -80.12,
        ymax: 25.97
      };
      
      const spatialUrl = `https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/ZCTA520/MapServer/0/query?where=1=1&geometry=${bbox.xmin},${bbox.ymin},${bbox.xmax},${bbox.ymax}&geometryType=esriGeometryEnvelope&spatialRel=esriSpatialRelIntersects&outFields=ZCTA5CE20,GEOID20&returnGeometry=false&outSR=4326&f=json`;
      
      console.log(`Testing spatial query: ${spatialUrl.substring(0, 120)}...`);
      
      const response = await fetch(spatialUrl);
      console.log(`Spatial query response status: ${response.status}`);
      
      if (response.ok) {
        const data = await response.json();
        const count = data.features ? data.features.length : 0;
        console.log(`Spatial query found ${count} ZIP codes`);
        
        if (data.features && data.features.length > 0) {
          const zips = data.features.map((f: any) => f.attributes.ZCTA5CE20).filter(z => z && z.startsWith('33'));
          console.log(`Miami area ZIPs (33xxx): ${zips.slice(0, 20).join(', ')}${zips.length > 20 ? '...' : ''}`);
        }
        
        results.tests.push({
          test: 'Spatial ZCTA Query',
          status: response.status,
          count: count,
          success: count > 0
        });
      }
    } catch (error) {
      console.log(`Spatial query error: ${error.message}`);
      results.tests.push({
        test: 'Spatial ZCTA Query',
        status: 'error',
        error: error.message,
        success: false
      });
    }

    console.log('=== TEST RESULTS SUMMARY ===');
    console.log(`Total tests: ${results.tests.length}`);
    console.log(`Successful tests: ${results.tests.filter(t => t.success).length}`);
    console.log(`Total ZIP codes found: ${results.totalFound}`);
    console.log(`Unique ZIP codes: ${[...new Set(results.zipCodes)].length}`);

    return new Response(
      JSON.stringify(results, null, 2),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Test error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
})