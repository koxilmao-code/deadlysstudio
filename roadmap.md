# Roadmap

## Current delivery
- [ ] Finish admin API customer grouping, speed sliders, bounded free queue, quota checks, and remove Tasks navigation
- [ ] Publish Talent directory and searchable jobs in main navigation
- [ ] Finish creator profile and multi-format portfolio editing
- [ ] Finish job posting, applications, applicant management, and completed-job studio reviews
- [ ] Add manual staff creator verification; leave automatic Roblox linking pending external setup
- [ ] Verify real signed-in workflows and phone/tablet layouts

- [x] Fix only the ten selected December 7 security findings; verify protections and update their statuses
- [x] Landing page + shared site chrome redesign (live charts from real tracked-game data, left menu spacing on every public page, rounded dashboard panels)
- [x] Game page: Overview (default) / Advanced / People views, remembered across visits
- [x] Server: real "pulse" data (top, rising, new tracked games, total players) + tracked rank on game page
- [x] Tests for daily-bucket / change math
- [x] Verify desktop, tablet, mobile
- [x] Assign Koxilmao as owner and add owner/admin/management/designer/customer support roles with secure role management
- [ ] Match the creator dashboard and staff workspace to the landing page styling
- [ ] Verify owner access, role protections, and desktop/mobile dashboard layouts
- [x] Fix Compare games: search any Roblox game, compare 2–4 side by side
- [ ] Later update — discovery lists: Trending Now, Fastest Growing, Rising, New Releases, Upcoming, Recently Updated, Hidden Gems, Dead Games Revival, Most Consistent, Highest Retention (needs private stats), Top Earning Estimates
- [ ] Admin API speed controls, customer/plan sections, free-account serial queue (15–90 seconds), hard 500/month cap; remove admin Tasks tab
- [ ] PRIORITY 1 — Studio alerts on the Developer API page: encrypted Discord webhook destinations for CCU changes greater than 20%, icon/description changes, and new peak-player milestones; 60-minute debouncing, owner-only masked destinations, admin delivery usage without URLs, and automatic disabling of deleted destinations
- [ ] PRIORITY 2 — Outrun Talent Exchange: searchable creator profiles, rich Roblox/video/3D/audio portfolios, skill/tool and availability filters, verified creator badges, paid-job requirements, structured applications, studio reviews, and external contact methods instead of chat
- [x] Configure the official Outrun Discord invite for Talent contact links
- [ ] Admin live request inspector: incoming endpoint, status, response time and privacy-conscious IP visibility
- [ ] Anomaly detection: flag request spikes such as 10 to 300 RPM with throttle/suspend actions
- [ ] Roblox Studio drop-in Luau SDK / OutrunSDK.rbxm for server-side HttpService calls; keep API keys out of client scripts
