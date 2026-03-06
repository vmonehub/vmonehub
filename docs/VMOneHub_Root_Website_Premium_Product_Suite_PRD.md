# VMOneHub Root Website - Premium Product Suite PRD

Version: 1.0  
Date: March 6, 2026  
Owner: VMOneHub Product + Platform Team  
Status: Draft for implementation

## 1. Product Summary

VMOneHub will have one root marketing and discovery website at:

- `https://www.vmonehub.com` (primary root)

The root site will present the full VM product suite and route users to each product app by subdomain.  
Example:

- Root: `www.vmonehub.com`
- Product: `billx.vmonehub.com`

## 2. Vision

Create a premium, trust-building root site that:

- Presents VMOneHub as a unified SaaS ecosystem.
- Clearly communicates each product's use case and launch timeline.
- Drives product discovery and conversion to each product subdomain.
- Supports current live apps and future planned apps with consistent structure.

## 3. Goals

- Establish a single canonical entry point for all VM apps.
- Provide clean subdomain-based routing for each product.
- Launch with VM BillX as available product and the rest as upcoming roadmap entries.
- Capture leads for upcoming products via waitlist/contact CTA.
- Keep architecture compatible with existing Traefik-based routing.

## 4. Non-Goals

- No in-scope build of all product apps in this PRD.
- No in-scope deep onboarding flows per product inside root domain.
- No shared auth implementation inside root site itself (root is discovery and routing first).

## 5. Target Users

- Business owners evaluating VM SaaS tools.
- Existing VM users navigating between products.
- Sales and partnership teams sharing one entry URL.

## 6. Product Suite Catalog and Launch Plan

Assumption: Month-only entries are mapped to calendar year 2026 unless explicitly stated otherwise.

| Product | Positioning | Subdomain | Launch Target | Status |
| --- | --- | --- | --- | --- |
| VM BillX | GST Billing | `billx.vmonehub.com` | February 2026 | Live / Priority |
| VM TaskX | Task Management | `taskx.vmonehub.com` | March 2026 | Planned |
| VM FleetX | Transportation Tracking | `fleetx.vmonehub.com` | April 2026 | Planned |
| VM MatriX | Matrimony + Event Management | `matrix.vmonehub.com` | May 2026 | Planned |
| VM InventoryX | Material Management | `inventoryx.vmonehub.com` | June 2026 | Planned |
| VM CabX | Travels Booking | `cabx.vmonehub.com` | July 2026 | Planned |
| VM CrmX | Customer Relationship Management | `crmx.vmonehub.com` | August 2026 | Planned |
| VM HrX | Payroll | `hrx.vmonehub.com` | September 2026 | Planned |
| VM DeskX | Ticketing Management | `deskx.vmonehub.com` | October 2026 | Planned |
| VM HealthX | Clinic Appointment | `healthx.vmonehub.com` | November 2026 | Planned |
| VM SplitX | Splitwise-style Shared Expense | `splitx.vmonehub.com` | December 2026 | Planned |
| VM AI-BotX | AI Chatbot for Websites and Apps | `aibotx.vmonehub.com` | December 2026 | Planned |
| VM RealityX | Property Listing + Brokerage | `realityx.vmonehub.com` | January 2027 | Planned |
| VM TrackX | GPS Tracking for Sales and Delivery | `trackx.vmonehub.com` | February 2027 | Planned |

## 7. Domain and Routing Requirements

### 7.1 Canonical Root

- `https://www.vmonehub.com` is canonical root website.
- `https://vmonehub.com` must 301 redirect to `https://www.vmonehub.com`.
- HTTP must redirect to HTTPS.

### 7.2 Product Subdomain Routing

- Each product card in root website must route to product subdomain.
- Example mandatory behavior:
  - Click VM BillX card -> redirect to `https://billx.vmonehub.com`.

### 7.3 Unknown Subdomains

- Unknown or unassigned subdomains should route to a standard fallback:
  - Option A: 302 to root website.
  - Option B: Branded 404/holding page on root domain.

Decision default: Option A (redirect to root).

## 8. Root Website Information Architecture

Required pages:

- `/` Home (primary landing + suite overview)
- `/products` Full product suite grid
- `/roadmap` Launch timeline by month
- `/about` Brand and platform story
- `/contact` Sales and partnership inquiries
- `/privacy` Privacy policy
- `/terms` Terms of service

## 9. UX and Content Requirements

### 9.1 Visual Direction

- Premium SaaS identity, not template-like.
- Strong typography hierarchy.
- Product cards with:
  - Product name
  - Category tag
  - Launch month
  - Status badge (`Live`, `Planned`, `Coming Soon`)
  - Primary CTA (`Open App` or `Join Waitlist`)

### 9.2 Home Page Sections

- Hero: VMOneHub umbrella positioning.
- Product Suite spotlight (top 6 cards + "View all").
- Launch timeline strip (month-wise progression).
- Why VMOneHub (cross-product value).
- Footer with legal, contact, social links.

### 9.3 Product Status UX Rules

- Live products:
  - CTA: `Open App`
  - Direct subdomain navigation.
- Planned products:
  - CTA: `Notify Me`
  - Waitlist form or contact capture.

## 10. Functional Requirements

### FR-1 Root Product Directory

- System must display all products in section 6 with sortable/filterable status.

### FR-2 Subdomain Redirect

- Clicking product CTA must route to assigned subdomain.
- Redirect must be secure HTTPS endpoint.

### FR-3 Launch Metadata

- Each product card must render planned launch month/year.

### FR-4 Waitlist Capture

- Planned products must support lead capture:
  - Name
  - Email
  - Company (optional)
  - Product of interest

### FR-5 SEO Metadata

- Unique title/description for Home, Products, Roadmap.
- Open Graph tags for sharable previews.

## 11. Technical Requirements

### 11.1 App Placement

- Create a dedicated root web app:
  - `apps/vmonehub-root`

### 11.2 Reverse Proxy (Traefik)

- Add host router for root:
  - `www.vmonehub.com` -> `vmonehub-root`
  - `vmonehub.com` -> redirect middleware -> `www.vmonehub.com`
- Add/maintain product host routers:
  - `billx.vmonehub.com` -> `vmbillx`
  - Future subdomains mapped to respective apps/services.

### 11.3 Environment Variables

Suggested root app env:

- `NEXT_PUBLIC_ROOT_DOMAIN=www.vmonehub.com`
- `NEXT_PUBLIC_BILLX_URL=https://billx.vmonehub.com`
- `NEXT_PUBLIC_TASKX_URL=https://taskx.vmonehub.com`
- Continue pattern for all products.

### 11.4 Availability and Performance

- Root page LCP target: <= 2.5s on 4G.
- CLS target: <= 0.1.
- Product card interaction latency: < 100ms on client.

## 12. Data Model (Root Site Content)

Use a simple CMS-ready JSON structure (local config first):

- `id`
- `name`
- `slug`
- `subdomain`
- `category`
- `launchMonth`
- `launchYear`
- `status`
- `description`
- `ctaType`

## 13. Security and Compliance

- HTTPS only.
- No sensitive secrets on client.
- Form endpoints must use bot/spam protection.
- Privacy and terms pages must be accessible from all pages.

## 14. Analytics and Tracking

Track:

- Product card clicks by product.
- Open App conversions by subdomain.
- Waitlist submits by product and month.
- Traffic source by campaign/referrer.

Recommended event names:

- `root_product_card_click`
- `root_open_app_click`
- `root_waitlist_submit`

## 15. Acceptance Criteria

- Root website accessible at `https://www.vmonehub.com`.
- `https://vmonehub.com` redirects to `https://www.vmonehub.com`.
- VM BillX card opens `https://billx.vmonehub.com`.
- All listed products appear with correct launch schedule.
- Planned products support waitlist capture.
- SEO metadata present on primary pages.

## 16. Rollout Plan

### Phase 1 (Immediate)

- Build and deploy root website scaffold.
- Publish all product cards and launch roadmap.
- Enable BillX routing from root.

### Phase 2 (Quarterly updates)

- Enable subdomains as each app goes live.
- Update statuses from `Planned` -> `Live`.
- Add product-specific landing pages as needed.

## 17. Risks and Mitigations

- Risk: Subdomain not provisioned at launch.  
  Mitigation: Temporary holding page per subdomain.

- Risk: Inconsistent naming and URLs across teams.  
  Mitigation: Central product registry config in root app.

- Risk: SEO dilution between root and product domains.  
  Mitigation: Clear canonical tags and internal linking policy.

## 18. Open Decisions

- Confirm whether root canonical should stay `www` long-term or apex domain.
- Confirm waitlist backend destination (existing backend vs dedicated marketing service).
- Confirm whether planned apps get placeholder landing pages on their own subdomains before full app launch.

