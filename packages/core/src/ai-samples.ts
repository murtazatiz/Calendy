// Sample AI answers to READING_SCHEMA, one per kind of Document (issues #21 and #22, D-078).
// The core tests turn them into Suggestions, and the web app's pretend providers send them back
// inside each provider's own reply, so the tests never make live (paid) AI calls.

const EMPTY = {
  document_kind: "other",
  language: "English",
  text: "",
  item_name: "",
  item_kind: "other",
  brand: "",
  model: "",
  seller: "",
  reference_number: "",
  purchase_date: "",
  warranty_months: 0,
  warranty_until: "",
  warranty_stated: false,
  service_every_months: 0,
  service_what: "",
  service_date: "",
  next_service_date: "",
  reminder_title: "",
  due_date: "",
  renewal_date: "",
  amount: "",
  currency: "",
  already_paid: false,
  patient_name: "",
  due_time: "",
  place: "",
  needs_login: false,
  medicines: [] as {
    name: string;
    dose: string;
    times_of_day: string[];
    as_written: string;
    food: string;
    every_days: number;
    days: number;
    as_needed: boolean;
    confidence: string;
  }[],
};

export type SampleName =
  | "acBill"
  | "warrantyCard"
  | "serviceReceipt"
  | "electricityBill"
  | "hindiBill"
  | "creditCardBill"
  | "insurancePolicy"
  | "prescription"
  | "eventPage"
  | "noticePage"
  | "signInPage"
  | "nothing";

export const AI_SAMPLES: Record<SampleName, typeof EMPTY> = {
  /** A GST invoice for an AC from Croma (issue #21). */
  acBill: {
    ...EMPTY,
    document_kind: "purchase_bill",
    text: "CROMA - Infiniti Retail Ltd, Andheri West, Mumbai. GSTIN 27AACCI1234F1Z5. TAX INVOICE No. CRM/2026/118734 Date: 14/03/2026. LG 1.5 Ton 5 Star AI DUAL Inverter Split AC RS-Q19YNZE Qty 1 ₹46,990.00. Installation ₹1,500.00. CGST 9% SGST 9%. Total ₹48,490.00. Warranty: 1 year comprehensive, 10 years on compressor.",
    item_name: "LG split AC",
    item_kind: "appliance",
    brand: "LG",
    model: "RS-Q19YNZE",
    seller: "Croma",
    purchase_date: "2026-03-14",
    warranty_months: 12,
    warranty_stated: true,
    service_every_months: 6,
    service_what: "AC service",
    amount: "₹48,490.00",
    currency: "INR",
    already_paid: true,
  },
  /** LG's warranty card for the same AC, with the extended warranty from the festive offer. */
  warrantyCard: {
    ...EMPTY,
    document_kind: "warranty_card",
    text: "LG Electronics India. WARRANTY CARD. Model: RS-Q19YNZE  Sr. No. 503KXYZ1234. Date of purchase: 14/03/2026. Dealer: Croma, Andheri West. Comprehensive warranty valid till 13/03/2028 (Festive offer: 1 + 1 year). Compressor: 10 years.",
    item_name: "LG split AC",
    item_kind: "appliance",
    brand: "LG",
    model: "RS-Q19YNZE",
    seller: "LG Electronics",
    purchase_date: "2026-03-14",
    warranty_months: 24,
    warranty_until: "2028-03-13",
    warranty_stated: true,
    service_every_months: 6,
    service_what: "AC service",
  },
  /** An Urban Company receipt for servicing that AC. */
  serviceReceipt: {
    ...EMPTY,
    document_kind: "service_receipt",
    text: "Urban Company. Service receipt #UC-88213. 25/11/2026. AC Service (Split) - Foam jet cleaning, LG 1.5 Ton, Model RS-Q19YNZE. Technician: Imran K. Amount paid ₹599. Next service recommended: 25/05/2027.",
    item_name: "LG split AC",
    item_kind: "appliance",
    brand: "LG",
    model: "RS-Q19YNZE",
    seller: "Urban Company",
    service_every_months: 6,
    service_what: "AC service",
    service_date: "2026-11-25",
    next_service_date: "2027-05-25",
    amount: "₹599",
    currency: "INR",
    already_paid: true,
  },
  /** A Mumbai electricity bill, in English. */
  electricityBill: {
    ...EMPTY,
    document_kind: "utility_bill",
    text: "Adani Electricity Mumbai Ltd. Electricity bill for November 2026. Consumer no. 150011234567. Bill date 28/11/2026. Units consumed 312. Amount payable ₹2,340.00. Due date 15/12/2026. Pay by due date to avoid delayed payment charges.",
    seller: "Adani Electricity",
    reference_number: "150011234567",
    reminder_title: "Pay Adani electricity bill",
    due_date: "2026-12-15",
    amount: "₹2,340.00",
    currency: "INR",
  },
  /** A Haryana electricity bill in Hindi (D-053). */
  hindiBill: {
    ...EMPTY,
    document_kind: "utility_bill",
    language: "Hindi",
    text: "दक्षिण हरियाणा बिजली वितरण निगम\nबिजली बिल – नवंबर 2026\nउपभोक्ता संख्या: 4567123489\nबिल तिथि: 29/11/2026\nबिल राशि: ₹1,845.00\nदेय तिथि: 18/12/2026\nदेय तिथि के बाद: ₹1,890.00",
    seller: "Dakshin Haryana Bijli Vitran Nigam",
    reference_number: "4567123489",
    reminder_title: "Pay DHBVN electricity bill",
    due_date: "2026-12-18",
    amount: "₹1,845.00",
    currency: "INR",
  },
  /** A credit-card statement: the total due, not the minimum. */
  creditCardBill: {
    ...EMPTY,
    document_kind: "utility_bill",
    text: "HDFC Bank. Regalia Credit Card statement. Card no. XXXX XXXX XXXX 4821. Statement date 22/11/2026. Total amount due ₹18,450.75. Minimum amount due ₹920.00. Payment due date 12/12/2026.",
    seller: "HDFC Bank",
    reference_number: "4821",
    reminder_title: "Pay HDFC credit card bill",
    due_date: "2026-12-12",
    amount: "₹18,450.75",
    currency: "INR",
  },
  /** A family health insurance policy. */
  insurancePolicy: {
    ...EMPTY,
    document_kind: "insurance_policy",
    text: "Star Health and Allied Insurance Co. Ltd. Family Health Optima Insurance Plan. Policy no. P/111111/01/2026/012345. Period of insurance: 01/04/2026 to 31/03/2027. Sum insured ₹10,00,000. Total premium ₹24,500 (incl. GST).",
    item_name: "Star Health family policy",
    item_kind: "insurance",
    brand: "Star Health",
    seller: "Star Health",
    reference_number: "P/111111/01/2026/012345",
    reminder_title: "Renew Star Health policy",
    renewal_date: "2027-03-31",
    amount: "₹24,500",
    currency: "INR",
  },
  /** A handwritten prescription for three medicines, at different times, with Courses (issue #23). */
  prescription: {
    ...EMPTY,
    document_kind: "prescription",
    text: "Dr. Anil Mehta, MBBS MD. Mehta Clinic, Andheri East. Date: 30/11/2026. Patient: Mr. Ramesh Sharma, 68 M. Rx 1) Tab Augmentin 625 mg 1-0-1 after food x 5 days 2) Tab Pantocid 40 mg 1-0-0 before breakfast x 10 days 3) Tab Montair LC 0-0-1 x 14 days. Review after 2 weeks.",
    seller: "Mehta Clinic",
    patient_name: "Mr. Ramesh Sharma",
    medicines: [
      { name: "Augmentin 625 mg", dose: "1 tablet", times_of_day: ["morning", "night"], as_written: "1-0-1 after food x 5 days", food: "after food", every_days: 1, days: 5, as_needed: false, confidence: "high" },
      { name: "Pantocid 40 mg", dose: "1 tablet", times_of_day: ["morning"], as_written: "1-0-0 before breakfast x 10 days", food: "before food", every_days: 1, days: 10, as_needed: false, confidence: "high" },
      { name: "Montair LC", dose: "1 tablet", times_of_day: ["night"], as_written: "0-0-1 x 14 days", food: "", every_days: 1, days: 14, as_needed: false, confidence: "low" },
    ],
  },
  /** A public event page (issue #24): a concert in Mumbai. */
  eventPage: {
    ...EMPTY,
    document_kind: "event",
    text: "Sunburn Arena ft. Alan Walker | Mumbai. Sat, 20 Dec 2026, 6:00 PM onwards. Jio World Garden, BKC, Mumbai. Tickets from ₹1,499.",
    seller: "BookMyShow",
    reminder_title: "Sunburn Arena ft. Alan Walker",
    due_date: "2026-12-20",
    due_time: "18:00",
    place: "Jio World Garden, BKC, Mumbai",
    amount: "₹1,499",
    currency: "INR",
  },
  /** A public notice (issue #24): a water cut in one ward. */
  noticePage: {
    ...EMPTY,
    document_kind: "notice",
    text: "Brihanmumbai Municipal Corporation. Water supply notice: water supply will remain shut in K-East ward (Andheri East) on Wednesday, 9 December 2026, from 10 am to 10 pm, for pipeline repairs. Citizens are requested to store water.",
    seller: "BMC",
    reminder_title: "Store water: no water supply 10 am to 10 pm",
    due_date: "2026-12-09",
    due_time: "10:00",
    place: "K-East ward, Andheri East",
  },
  /** A page that turned out to be a sign-in screen, as AI sees it. */
  signInPage: {
    ...EMPTY,
    text: "Sign in. Email or mobile phone number. Continue. New to Amazon? Create your Amazon account.",
    needs_login: true,
  },
  /** Something with nothing to set up. */
  nothing: {
    ...EMPTY,
    text: "Happy birthday Asha! Love, Ravi",
  },
};
