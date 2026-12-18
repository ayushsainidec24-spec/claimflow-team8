# Week 1 Client Questions — Arogya Mitra TPA (Team No 8)

**To:** Dr. Kavitha Reddy (Head of Claims, Arogya Mitra TPA Services Private Limited)  
**Subject:** ClaimFlow Phase 1 — Confirmation of BRD v1.0 & First Question List  

Dear Dr. Reddy,

We (Team No 8) have reviewed `ArogyaMitra-BRD-v1.0.pdf`, `AMT_document_formats.pdf`, and the data specification for `AMT_MEMBERS_17NOV.csv`. Before we finalise the member data loader and calculation engine, could you please confirm the following open points?

1. **Floater vs Individual Sum Insured (Open Point 1):**  
   `AMT_MEMBERS_17NOV.csv` repeats `SUM_INSURED` on every row and does not explicitly state whether a policy is a family floater or individual cover. Should we treat all 38 corporate policies in the file as **family floaters** (one shared sum insured per `POLICY_NO + EMP_NO` family group), or is there a specific rule/policy prefix to identify individual policies?

2. **Charges Associated with Room Rent (Open Point 2):**  
   Business Rule 3 specifies that **Pharmacy** and **Consumables** are never reduced in proportion when room rent exceeds the limit. Among the remaining bill categories (`ICU`, `Professional fees`, `Investigations`, `Other`), which categories should be reduced in the same proportion (`limit / charged_rate`)?

3. **Already-Used Sum Insured for Current Policy Year (Open Point 3):**  
   `AMT_MEMBERS_17NOV.csv` does not include the sum insured already consumed earlier in the current policy year. How will opening balances / prior utilisation be provided before go-live (e.g., an opening balance import file or starting from zero for new claims in ClaimFlow)?

4. **Meaning of `"SINGLE AC"` Room Limit (Open Point 4):**  
   Some rows specify `ROOM_LIMIT = "SINGLE AC"`. When a hospital has multiple Single AC room categories (e.g., Standard Single AC vs Deluxe Single AC), should the system treat `"SINGLE AC"` as matching the lowest/standard Single AC tariff at that hospital, or flag it for manual limit entry by the Medical Officer?

5. **Co-pay Scope — Member vs Whole Family (Open Point 5):**  
   In some families, `COPAY` (`10` or `20`) is marked only on specific members (such as `FATHER` or `MOTHER`). Does co-pay apply **only to claims for that individual member**, or to every claim under that family?

6. **Duplicate Member Rows & Data Cleaning Rules (Open Point 6 & Section 8):**  
   - When the same member appears twice in `AMT_MEMBERS_17NOV.csv` with different `START_DT`/`END_DT` dates, which row should take precedence (latest `END_DT`, widest period, or last row)?
   - For rows where `EMP_NO` is blank on a dependant, is linking via the base `MEMBER_ID` prefix (e.g., `AM40021877-1` → `AM40021877`) approved?
   - For `DOB` values showing only a birth year (e.g., `1990`), may we normalise to `1990-01-01` and record it as `"loaded with stated correction"`, while leaving out future-dated DOBs?

7. **Non-Payable Items List & Denial Reasons (R23 & Rule 7):**  
   Could you please share the **~60 non-payable items list** (referenced in Section 14) and the **fixed list of denial reasons** (referenced in Section 11, Rule 7) so we can seed them into the system?

Thank you,  
Team No 8 (Ayush Saini, Mandhare, Sanket)
