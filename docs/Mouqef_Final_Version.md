# Mowqf: Team Brief v2 (final, locked)

**CIH Bank University Hackathon Tour 2026 · AUI Ifrane · Dec 4 to 6**
**Team:** Yassine Ech-chafai (Business) · Mohamed Amine Menouer (CS, senior, tech lead) · Mohammed El Jahid (CS)
**Last update:** Sun Dec 6, 00:15 (added cancellation fees, favorites, outside-the-app rule, loyalty system) · Pitch: **Sun Dec 6, 13:00, Aud 4 (12 min max)**

---

## 1. The idea in one sentence

> **Mowqf connects employers with verified workers, guarantees their wages upfront, and pays them through a CIH wallet, the same day.**

**The problem**
- Day workers are paid in cash, with no proof and no guarantee. Unpaid wages are their number one fear.
- Employers can't easily find reliable, verified workers.
- Workers have no bank history, so the banking system can't see them.
- About two thirds of jobs in Morocco are informal (HCP). In agriculture it is about 97%.

---

## 2. Locked decisions (summary)

| # | Topic | Decision |
|---|---|---|
| 1 | Sectors | **All sectors**: agriculture, construction, household, moving... |
| 2 | Personas | **Bulk employers** (pitch example: farms) and **occasional employers** (pitch example: household hiring an electrician), worked in parallel |
| 3 | Core value | **Escrow** (guaranteed wages) + **KYC verified workers** + **same day payment** to a CIH wallet + **income history** |
| 4 | Name | **Mowqf**. We put elmo9f (الموقف) on the competitor slide ourselves |
| 5 | Wallet | Workers start at **N2** (phone + CIN photo) |
| 6 | Worker credit | Optional **"Link my CIH account"**. Mowqf never lends |
| 7 | Scope | Only the **wage transaction** between employers and workers. No farm financing |
| 8 | Fees | **0 MAD base fee at launch**, then fees per persona |
| 9 | Add-ons | Paid options from phase 1 (backup workers, transport). Premium bundle in phase 2 |
| 10 | Loyalty | Starts at **launch** (non cash rewards first) |
| 11 | AI | AI agent for **requirements and job descriptions** only. Rating = simple code |
| 12 | Launch | Pilot city **Casablanca** (2 or 3 mouqefs), then 2 to 3 other big cities |
| 13 | Field team | The 3 founders on site at launch, then trained local ambassadors |

---

## 3. Personas and fees

| | Bulk employers | Occasional employers |
|---|---|---|
| Pitch example | Farm hiring 30 pickers for a harvest | Household hiring an electrician |
| Why they use Mowqf | Fast access to a rated, verified pool; no cash to carry; payroll proof; re-hire the same crew in one tap | Saves time and effort; verified (KYC) workers they can trust; payment guaranteed |
| Main barrier | Prefer informal cash and phone recruitment | Already have free directories (M3almi, elmo9f) |
| Fee model (after launch) | **Flat fee per worker per day, decreasing by tiers** | **% of the job, with a minimum** (higher than bulk) |
| Example (hypotheses to validate) | 1 to 10 workers: 3 MAD · 11 to 50: 2.5 MAD · 50+: 2 MAD | 8% of the job, minimum 10 MAD |

**Rules**
- The **employer pays**, the **worker never pays** a Mowqf fee. The worker receives 100% of his wage.
- **Launch offer:** 0 MAD base fee, announced as a "launch offer" from day one. Proposed trigger to start charging: after the first 6 months, or after a set number of worker-days per employer.
- The bulk discount exists to bring **all** of an employer's volume onto Mowqf.

**Example (farm, bulk tier, after launch):** 30 workers × 30 days × 2.5 MAD = 2,250 MAD for Mowqf. Wage bill at the farm minimum wage: 30 × 30 × 97.44 = 87,696 MAD.

---

## 4. Paid add-ons (employer's choice)

| Phase | Model |
|---|---|
| Phase 1 | Free base + **paid add-ons** (freemium) |
| Phase 2 | Add-ons sold one by one, or a **Premium subscription** bundling all add-ons for less |

**Add-on A: Backup workers**
- Waitlisted workers, clearly told they are **on standby** and can be called at any time.
- Waitlisted workers who are **not called receive a standby fee**, paid by the employer through the add-on (otherwise they won't stay on the list).
- **No-show penalty** for workers: lower rating, then suspension after repeated no-shows.

**Add-on B: Transport**
- Partner with **small licensed personnel transport operators**.
- **Pay per ride, no minimum usage commitment.** Mowqf earns a commission per ride.
- Offered only where a partner exists.
- **Never** operate pickup trucks: transporting workers in pickups is unsafe and described as illegal, with frequent deadly accidents (e.g. El Hajeb to Ifrane road, Dec 2023; Sidi Harazem, May 2026).
- Pitch line: *"Mowqf workers travel safely, in licensed vehicles."*

---

## 5. How a job works

1. **Employer posts a job.** The AI assistant helps write precise requirements (see section 6).
2. **Lead times:**

| Job type | Minimum | Recommended |
|---|---|---|
| Bulk (10+ workers) | 48 hours | 3 to 7 days for multi-day jobs |
| Occasional (1 to 3 workers) | 4 hours ("urgent") | 24 hours |

3. **Escrow:** employer funds wages when the job is confirmed, at the latest 24 hours before start. Funds are held **at CIH**.
4. **Workers accept** (Darija voice, phone).
5. **Check in / check out** by GPS or QR code.
6. **Release:** the employer has a short window (e.g. 2 hours) to raise a problem. Otherwise **wages are released automatically** to each worker's CIH wallet.
7. **Cash out** or keep the money in the wallet / linked CIH account.
8. **Ratings both ways.**

**Cancellation by the employer**

| When the employer cancels | Cancellation fee | Who gets it |
|---|---|---|
| More than 24 h before start | 0 MAD | No fee |
| Less than 24 h before start | 25% of the day's wage | 80% to the worker, 20% to Mowqf |
| **After the worker arrived on site** (GPS / QR check-in) | **50% of the day's wage** | **80% to the worker** (transport + lost day), 20% to Mowqf |
| After work started | Hours worked paid in full + the on-site fee | Worker (fee split 80 / 20) |

- Example at the farm minimum wage: on-site cancellation fee = 50% × 97.44 ≈ 48.72 MAD → **≈ 39 MAD to the worker**, ≈ 9.74 MAD to Mowqf.
- **Automatic:** the fee is taken from the escrow the employer already funded. No chasing, no negotiation.
- **Proof:** the worker's GPS / QR check-in at the right place and time. No check-in, no fee.
- Percentages are proposals to validate.

**Disputes**
- Employers must give **very specific, detailed requirements**. They become the **evaluation scale** for our experts.
- Support is online first: **call, SMS, WhatsApp** (Darija).
- If on-site verification is needed, **an expert in the domain** intervenes.
- Most farm and day-labour disputes are about attendance and hours, which check-in data solves.

---

## 6. AI and rating

**AI agent (requirements and job description assistant)** · recommended by a mentor
- Warns the employer about **missing specs**: hours, tools, transport, meals, safety.
- Fixes **vague wording**: "clean the garden" → "remove weeds on 200 m², take green waste away".
- Flags a **wage below the legal minimum** (e.g. farm minimum 97.44 MAD/day).
- Produces the final **job card**, used as the contract in disputes.
- Demo tip: run it in French or Darija in Latin letters (more reliable than Arabic-script Darija).

**Rating and recommendation (simple code, no AI)**
- Weighted score: stars + completion rate + no-show rate.
- Top-rated workers see new jobs first.

**Favorites**
- An employer who liked a worker adds him to **Favorites**.
- Favorite workers get the employer's next jobs **first** (priority invitation), and are suggested more often.

**If employer and worker go outside the app (simple answer)**
- If they choose informal contact outside Mowqf, **both lose all guarantees and safety**:
  - **Worker:** no guaranteed pay, no cancellation fee, no income history, no loyalty points, no rating.
  - **Employer:** no escrow protection, no dispute support, no backup worker, no payroll proof.
- Staying on Mowqf is their choice, and the safest one.
- **Later (not now, to keep costs low):** an in-app contact system (masked calls / SMS relay that work without internet, optional in-app chat).

---

## 7. Workers: wallet and cash out

**Wallet levels (Bank Al-Maghrib)**

| Level | What the worker provides | Max balance |
|---|---|---|
| N1 | Phone number | 200 MAD (only about 2 days of farm wages) |
| **N2 (our default)** | Phone + **CIN photo** | **5,000 MAD** |
| N3 | Interview + account form | 20,000 MAD |

- Starting at N2 also gives us **KYC verified workers**, which employers trust.
- 13.8 million payment accounts were open in Morocco at the end of 2024: wallets are already common.

**Cash out options**
- Wallet cash out at an **agent**
- **Cardless ATM withdrawal** (one of our strongest points, per the mentor)
- ATM with a **CIH bank card**, if the worker opens and links a CIH account

**"Link my CIH account" (credit path)**
- The worker opens a CIH bank account and links his RIB in Mowqf.
- His wages are transferred to it (Transfert Virement API, 0 MAD fee in the docs).
- His salary history at CIH builds his credit status. **CIH decides on credit, not Mowqf.**
- Technical note: the transfer API asks for an OTP each time. True automation needs a standing consent in production. Simulated in the demo.

---

## 8. Value for CIH (mentor question)

- **New business clients:** employers open CIH pro accounts.
- **New retail clients:** every worker opens a CIH wallet (N2), many of them unbanked.
- **Deposits:** escrow money sits at CIH before release.
- **Conversion:** wallets turn into full CIH bank accounts ("Link my CIH account").
- **Transaction volume:** every wage goes through CIH rails.
- **Data and traceability:** verified income history, in line with Morocco's financial inclusion and cash reduction goals.
- Pitch line: *"Each farm brings CIH 1 business account and 30 new retail clients."*

⚠️ Say **"traceability and financial inclusion"** to the jury. **Never** say "tracking" in user marketing.

---

## 9. "People don't want to go formal because of taxes" (mentor question)

**Answer with numbers:**
- **Workers:** income tax only starts above 40,000 MAD/year (2025 reform). A worker at the farm minimum wage, working every day of the year: 97.44 × 26 × 12 = 30,401 MAD → **0 income tax**.
- **Farms:** farms with revenue under 5 million MAD keep a permanent tax exemption on farm income.
- **The real cost is CNSS contributions**, not tax: about 21% on top of the gross wage (≈ 534 MAD/month per worker at the minimum wage).
- **Paying below the minimum wage** can cost 25,000 to 30,000 MAD in fines (doubled if repeated).

**Our approach: "formal-ready, not forced"**
- Phase 1: Mowqf is a digital payment tool. Paying digitally does not trigger a tax filing by itself.
- Phase 2 (optional): one-click CNSS export for employers who want to declare. Workers get AMO health coverage.
- Incentives: protection against fines, payroll proof for buyers and audits, access to bank products.
- We **never promise to hide income**. CIH is a regulated bank.

---

## 10. Go-to-market

**Launch:** pilot in **Casablanca**, at 2 or 3 mouqefs, then 2 to 3 other big cities.
- Why Casa: biggest job market (construction, households, moving), many mouqefs, farms come to recruit there, CIH headquarters.

**Field team**
- Phase 1: the **3 founders on site** (launch weeks and weekends).
- Then: 2 or 3 **paid local ambassadors** in Casablanca (e.g. students paid per verified worker), supervised by the founders.
- Pitch line: *"We start on site ourselves, then train local ambassadors so it scales."*

**Employer marketing**
- **SIAM**, Meknès, April 19 to 27, 2027 (2026 edition: 1.1M+ visitors, 1,590 exhibitors, 500+ cooperatives). Arrive with pilot numbers.
- Social media ads.
- Catchy tagline: to do.

**Worker marketing**
1. Stands at the mouqef (onboarding on the spot with N2 wallet)
2. NGOs and associations
3. WhatsApp groups and voice notes in Darija
4. TikTok, Instagram and Facebook testimonial videos ("paid the same day")
5. Stands on weekly souk days
6. Local radio
- Suggested extra: worker referral (points + job priority), linked to the loyalty system.

---

## 11. Loyalty (from launch)

**How it works:** every good action earns points. Points move users up levels (**Bronze → Silver → Gold**). Bad actions cost points. Same logic for both sides.

**Workers**

| Action | Points |
|---|---|
| Job completed | + points |
| On time (checked in at the right time) | + points |
| 5-star rating | + points |
| Rebooked by a "favorite" employer | ×2 on that job |
| Refers a new verified worker | + points |
| **No-show** | **− points** |

**Employers**

| Action | Points |
|---|---|
| Each worker-day paid through the app | + points |
| Wages funded on time | + points |
| Good rating from workers | + points |
| Rebooks a favorite worker | ×2 |
| Refers another employer | + points |
| **Late cancellation** | **− points** |

**Rewards**

| | Phase 1 (launch, costs Mowqf nothing) | Phase 2 (money value) |
|---|---|---|
| Workers | Gold workers see new jobs first; "Verified pro" badge; chosen first as paid backup workers | Points → wallet cashback; free ATM withdrawals for Gold |
| Employers | "Trusted employer" badge (workers accept faster); priority access to Gold workers; one free backup worker trial | Discounts on Mowqf fee; free Premium month; cashback |

**Why it helps**
- Keeps users in the app: points and levels are lost outside it.
- Improves quality: no-shows and late cancellations cost points.
- Costs nothing at launch.

**To define later, after market research:** exact point values, level thresholds, points to MAD conversion, and the cost of phase 2 rewards.

---

## 12. Competitors

| Competitor | What they do | Our difference |
|---|---|---|
| **elmo9f (الموقف)** | Connects clients with skilled workers, all cities | No escrow, no CIH payment |
| M3almi | Craftsmen directory, quotes, WhatsApp contact | Only connects; no payment guarantee |
| JobUp | Service marketplace, 100k+ downloads | Cash and negotiation |
| Bricool | Artisan marketplace | No payment layer |
| ManzelHelp | Home services, cash payment | No guaranteed pay |
| Madmoun | BAM licensed payment account | Wallet only, no job layer |
| Traditional brokers | Recruit and transport workers by phone | Mowqf replaces them, with verified workers, guaranteed pay and safe transport |
| Cash | Current payment method | Our biggest competitor: we reduce cash, we don't eliminate it |

**Key answers**
- *"elmo9f / M3almi already exist."* → "They only connect people. We **guarantee the payment** (escrow), **verify the worker** (KYC), and **pay through CIH** (wallet, cardless ATM)."
- *"Competitors are strong in Casablanca."* → "None of them offers escrow or CIH payments."
- *"Casablanca is expensive for field work."* → "We start with 2 or 3 mouqefs, not the whole city."

---

## 13. CIH API mapping

Source: CIH Wallet API doc (v2.0.19/2.0.20) and BaaS Pro/TPE API doc (v1.0). **Sandbox only, mock server, fictive data. Valid OTP: `123456`.**

| Step | Actor | API | Doc section | Demo status |
|---|---|---|---|---|
| Employer opens pro account | Employer | SubmitKYB → SubmitKYC → VerifyIdentityProof → SignAgreement → CreateAccount (`merchantEnabled: true`) | BaaS 4.1, 4.2 | Simulated |
| Employer funds escrow | Employer → Mowqf | CreateInstantPayment or CreatePaymentLink | BaaS 4.3, 5.1 | Functional on mock |
| Large payment approval | Employer | ApprovePayment (OTP) | BaaS 5.2 | Functional on mock |
| Worker opens wallet (N2) | Worker | PreCreateClientAccount → Activation → Upgrade | Wallet 3.2, 3.3, 3.13 | Functional on mock |
| Wage payout | Mowqf → Worker | Merchant to Wallet (simulation → OTP → confirmation) | Wallet 3.27 | Functional on mock |
| Cash out | Worker | Cash OUT (agent) or Retrait GAB (cardless ATM) | Wallet 3.11, 3.30, 3.22 | Simulated |
| Wages to bank account | Worker | Transfert Virement (wallet → RIB) | Wallet 3.28 | Simulated |
| Income history | Worker | Transaction history + balance | Wallet 3.8, 3.9 | Functional on mock |
| Notifications | System | CreateWebhookSubscription (`payment.status_changed`, `transaction.created`) | BaaS 4.5, 7 | Simulated |

**Sandbox rules**
- Instant payment cap: 20,000 MAD per transfer. Above 10,000 MAD → `PENDING_APPROVAL` → ApprovePayment.
- Every payment creation needs an `Idempotency-Key` header (UUID v4).
- Mock files: `baas-pro-tpe-openapi.yaml`, `baas-pro-tpe.postman_collection.json`.

---

## 14. CIH fees (from the CIH docs)

On slides, write **"based on CIH sandbox fees"**.

| Operation | Fee |
|---|---|
| Wage payout (Merchant to Wallet) | **0 MAD** |
| Employer instant payment | **0 MAD** |
| Wallet to bank transfer | **0 MAD** |
| Wallet to Merchant | 0 MAD |
| Cash IN / Cash OUT (v1) | 0 MAD |
| Cash IN / Cash OUT (V2) | 10 MAD |
| Cardless ATM withdrawal | **3 MAD** |
| Merchant to Merchant | 4 MAD |
| Wallet to Wallet | 6 MAD |

---

## 15. Honest gaps (say them, judges value this)

| Gap | How we handle it |
|---|---|
| No escrow API | Funds held at CIH in Mowqf's merchant wallet, released after attendance is confirmed. Our logic on top of CIH rails |
| No loan product for individuals | Mowqf does not lend. Worker links a CIH account; CIH judges his credit |
| Bank transfer needs an OTP each time | Standing consent in production; simulated in the demo |
| Escrow regulation | Funds must sit at CIH, Mowqf acts as a technical partner (to confirm with CIH) |

---

## 16. Risks and jury Q&A

| Likely question | Our answer |
|---|---|
| Why would bulk employers leave cash and brokers? | Faster access to a rated pool, backup workers, safe transport, no cash handling, payroll proof. Free at launch |
| What if workers don't show up? | Backup workers add-on + no-show penalties |
| Workers can't read or don't have smartphones? | Darija voice, phone + CIN onboarding at the mouqef, WhatsApp support |
| How do you make money? | Fee per worker per day (bulk) or % of job (occasional) after launch, plus paid add-ons, then Premium |
| How do you survive the free phase? | Paid add-ons + CIH partnership (bonus per account opened) + incubator funding |
| Won't users leave when the fee starts? | Announced as a launch offer from day one; loyalty points; bulk tiers keep it cheap |
| You're students in Ifrane. Who is on site? | Founders at launch, then trained paid ambassadors in Casablanca |
| Is transport safe? | Only licensed partners, pay per ride, never pickups |
| What if the employer cancels after the worker arrived? | Automatic cancellation fee from escrow, 80% goes to the worker |
| Won't employers take the worker's number and leave? | They can, but both lose all guarantees and safety: guaranteed pay, escrow, disputes, backup workers, ratings and loyalty points |

---

## 17. Task split

| Who | Tasks | Playbook blocks |
|---|---|---|
| **Yassine** (Business) | Value proposition, personas, fees and add-ons, competitors, go-to-market (Casa, marketing), cost structure, roadmap table | 2, 3, 5, 7, 8 |
| **Mohamed Amine** (Senior, tech lead) | CIH mock server, escrow and payout flow (Merchant to Wallet), API integration note (functional / simulated / planned) | 6, 9 |
| **Mohammed** (CS) | Demo screens (employer posts job → worker accepts → paid), AI requirements assistant, rating logic | 4, 9 |
| **All three** | Vision and mission, slide review, 2 full rehearsals with a 12-minute timer | 1, 10 |

---

## 18. Timeline

| When | What |
|---|---|
| **Sat tonight** | Each person drafts their blocks |
| **Sat before 23:00** | Slides assembled + first rehearsal |
| **Sun 09:00 to 12:00** (Hall of 8B) | Fix demo, final rehearsal, jury Q&A practice |
| **Sun 12:00 to 13:00** | Lunch |
| **Sun 13:00 to 16:30** (Aud 4) | Team pitches: 14 teams × 12 min |
| **Sun 17:00 to 18:00** (Aud 4) | Awards and closing |

---

## 19. Key facts and sources

| Fact | Source |
|---|---|
| Farm minimum wage (SMAG): 97.44 MAD/day since April 1, 2026 | le360.ma, dreamjob.ma |
| Income tax exemption up to 40,000 MAD/year (2025 reform) | hespress.com, bladi.net |
| Farms under 5M MAD revenue: permanent tax exemption on farm income | medias24.com, hespress.com (DGI guide) |
| Employer cost per minimum wage farm worker: 3,067.74 MAD/month (gross 2,533.44) | le360.ma |
| Fines for paying below minimum wage: 25,000 to 30,000 MAD, doubled if repeated | upsilon-consulting.com |
| Wallet caps: N1 200 MAD, N2 5,000 MAD, N3 20,000 MAD | fnh.ma, medias24.com |
| 13.8M payment accounts in Morocco at end of 2024 | fnh.ma (Bank Al-Maghrib data) |
| Two thirds of jobs informal; 97% in agriculture | HCP via Reuters |
| SIAM 2027: Meknès, April 19 to 27, 2027 | Team France Export, telecontact.ma |
| Farm worker transport accidents | le360.ma, medias24.com, h24info.ma |
