# Venue research checkpoint — 10 December 2026

Photos use Wikimedia Commons licences with individual credits in data/venue-photos.json and /photo-credits. Search results were checked for venue/branch identity; unrelated matches were rejected. Search absence does not prove that no reusable image exists. Official website photos were not copied without reuse permission.

Official fields checked: Qima Cafe, Host Cafe, Store Street Espresso, Kaffeine, Prufrock Coffee, The Monocle Cafe, Santander Work Cafe Triton Square, Santander Work Cafe Cheapside, Santander Work Cafe Kensington, WatchHouse Fitzrovia, artFix Greenwich. Existing source reports remain intact; a field-level overlay supplies only the researched facts. Details that are not published remain unknown/ask the venue.

| Venue | Reusable photo | Official fields checked |
| --- | --- | --- |
| Bloomsbury Coffee House | Not yet secured | Not yet checked |
| Store Street Espresso | Added | hours_as_reported |
| The Observatory Coffee Shop | Not yet secured | Not yet checked |
| PROJECT68 | Not yet secured | Not yet checked |
| Blooms Coffee & Pizza | Not yet secured | Not yet checked |
| Waterstones Gower Street cafe | Added | Not yet checked |
| Camera Museum cafe | Added | Not yet checked |
| Riding House Bloomsbury | Not yet secured | Not yet checked |
| Riding House Cafe | Not yet secured | Not yet checked |
| Ben's House | Not yet secured | Not yet checked |
| Waterstones Tottenham Court Road cafe | Not yet secured | Not yet checked |
| Ambrose at Heal's | Not yet secured | Not yet checked |
| Kiss the Hippo Fitzrovia | Added | Not yet checked |
| Kaffeine | Added | hours_as_reported |
| WatchHouse Fitzrovia | Not yet secured | hours_as_reported |
| Lantana Fitzrovia | Added | Not yet checked |
| Ole & Steen Eastcastle Street | Not yet secured | Not yet checked |
| Qima Cafe | Not yet secured | hours_as_reported, address |
| Costa Coffee Great Portland Street | Not yet secured | Not yet checked |
| KIN Cafe & Restaurant | Not yet secured | Not yet checked |
| Caffe Presto | Not yet secured | Not yet checked |
| Black Street Coffee | Not yet secured | Not yet checked |
| Attendant Fitzrovia | Added | Not yet checked |
| Mortimer House Kitchen | Not yet secured | Not yet checked |
| Apple Butter Cafe Langham Place | Not yet secured | Not yet checked |
| Caffe Nero Regent Street | Not yet secured | Not yet checked |
| The Monocle Cafe | Not yet secured | hours_as_reported |
| GSQ | Not yet secured | Not yet checked |
| Grind Beak Street | Not yet secured | Not yet checked |
| Coffee Island Covent Garden | Not yet secured | Not yet checked |
| Redemption Roasters Covent Garden | Not yet secured | Not yet checked |
| Apple Butter Cafe Seven Dials | Not yet secured | Not yet checked |
| Prufrock Coffee | Added | hours_as_reported |
| FWD:Coffee Farringdon | Not yet secured | Not yet checked |
| Caravan King's Cross | Added | Not yet checked |
| Frothee | Not yet secured | Not yet checked |
| Santander Work Cafe Triton Square | Not yet secured | wifi, laptops, access, time_limit, hours_as_reported |
| The Wren | Not yet secured | Not yet checked |
| Notes Coffee St Paul's | Not yet secured | Not yet checked |
| Santander Work Cafe Cheapside | Not yet secured | wifi, laptops, access, time_limit, hours_as_reported |
| Host Cafe | Added | wifi, laptops, noise, time_limit, hours_as_reported, address |
| Ozone Coffee Roasters Shoreditch | Not yet secured | Not yet checked |
| East Gecko Coffeehouse | Not yet secured | Not yet checked |
| Project 44 | Not yet secured | Not yet checked |
| Coffee Junction | Not yet secured | Not yet checked |
| Sabretooth | Not yet secured | Not yet checked |
| Batch Baby | Not yet secured | Not yet checked |
| Wave | Not yet secured | Not yet checked |
| Market Cafe | Not yet secured | Not yet checked |
| Footnote | Not yet secured | Not yet checked |
| Knees Up | Not yet secured | Not yet checked |
| artFix Greenwich | Not yet secured | hours_as_reported, laptops |
| Trampoline | Not yet secured | Not yet checked |
| Blighty Coffee | Not yet secured | Not yet checked |
| With Milk | Not yet secured | Not yet checked |
| Pasero | Not yet secured | Not yet checked |
| Lumberjack Camberwell | Added | Not yet checked |
| Gladwell's Deli & Grocery | Not yet secured | Not yet checked |
| Daydreamer | Not yet secured | Not yet checked |
| Stir Coffee | Added | Not yet checked |
| Volcano Coffee Works | Not yet secured | Not yet checked |
| Bean & Hop | Added | Not yet checked |
| Juliet's Quality Foods | Added | Not yet checked |
| WatchHouse Battersea Power Station | Not yet secured | Not yet checked |
| Chestnut Bakery Belgravia | Not yet secured | Not yet checked |
| New Forms | Not yet secured | Not yet checked |
| Santander Work Cafe Kensington | Not yet secured | wifi, laptops, access, time_limit, hours_as_reported |
| Mawi Cafe | Not yet secured | Not yet checked |
| The Rug | Not yet secured | Not yet checked |
| The Elder Press Cafe | Not yet secured | Not yet checked |
| Artisan Ealing | Not yet secured | Not yet checked |
| Momentum | Not yet secured | Not yet checked |

## Free busyness

Signed-in visitor reports are implemented. They are self-reports, not sensor measurements or official occupancy. Each account contributes its latest report for a venue within 30 minutes. Public summaries average those reports, count reports and provide timestamps; no user IDs or coordinates are returned. Writes require a confirmed account, an explicit here-now confirmation and database-enforced rate limits. No paid service is used. UCL venues link to the official live seating dashboard; no undocumented feed is scraped.

## Supabase audit

Applied visitor_busyness only to supahackathon (ggiqtygcxerqbwzjmmqk) after verifying organization team supa (mtgrzqwuvisvifyscfte). Code only SQL, no explanatory database comments. Transactional checks passed and were rolled back; no test accounts/reports were retained. Existing advisor warnings: public.rls_auto_enable is executable by anon/authenticated; leaked-password protection is disabled. These pre-existing settings were left unchanged.

The private report table intentionally has no permissive RLS policies or client grants; only constrained private functions can access it. Expired records are excluded immediately; old records are pruned on later submissions.

Existing advisor references: [function execution permissions](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
