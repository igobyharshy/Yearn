-- Local development only. The question library lives in a migration, so every environment gets it.

-- Nudges go through the local function. The live project has its own address: see docs/OPERATIONS.md.
update private.nudge_service set url = 'http://api.supabase.internal:8000/functions/v1/nudge';
