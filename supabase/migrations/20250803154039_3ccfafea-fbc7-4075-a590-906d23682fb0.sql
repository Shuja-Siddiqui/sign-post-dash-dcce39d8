-- Add zip code 33140 to the installer's territory
UPDATE territories 
SET zip_codes = array_append(zip_codes, '33140')
WHERE id = '7f4fffb4-d1df-4752-afff-e434102832a6' AND NOT '33140' = ANY(zip_codes);