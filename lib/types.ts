// Currency contract: Order.amount, Refund.amount and PublicSettings.price are CNY yuan (not cents).
export type ProductType = "personalized" | "summary";
export type Source = {
  content?: string;
  images?: PostImageText[];
  id: string;
  title: string;
  url: string;
  excerpt: string;
  type: string;
  publishedAt?: string;
};
export type PostImageText = {
  index: number;
  status: "complete" | "empty" | "failed" | "unavailable" | "pending";
  text?: string;
  errorCode?: string;
  attempts?: number;
  nextRunAt?: number;
};
export type AnswerMode =
  | "personal"
  | "knowledge"
  | "discussion"
  | "debate"
  | "mixed"
  | "written";
export type KnowledgeQuestion = {
  support?: { sourceId: string; quote: string }[];
  title?: string;
  answerMode?: AnswerMode;
  mode?: "oral" | "written";
  id: string;
  zh: string;
  en: string;
  theme: string;
  sourceIds: string[];
  intent: string;
};
export type Programme = {
  questionMinimumPolicy?: 1;
  unavailability?: {
    code: "INTERVIEW_QUESTION_COUNT_TOO_LOW";
    interviewQuestionCount: number;
    minimumRequired: number;
    checkedAt: string;
  };
  formatVersion?: 4;
  interviewFlow?: InterviewFlow;
  writtenExam?: WrittenExam;
  id: string;
  schoolId?: string;
  schoolAliases?: string[];
  school: string;
  name: string;
  shortName: string;
  aliases: string[];
  status: string;
  sourceCount: number;
  questionCount: number;
  summary: string;
  updatedAt: string;
  version: number;
  sources?: Source[];
  questions?: KnowledgeQuestion[];
};
export type Material = {
  id: string;
  kind: "ps" | "cv" | "invitation" | "extra";
  name: string;
  size: number;
  type: string;
  parsed: boolean;
  expiredAt?: string;
  createdAt: string;
  text?: string;
  review?: {
    status: "pending" | "confirmed";
    warnings: string[];
    emptyPages?: number[];
    pageCount?: number;
    errorCode?: string;
    source?: "parsed" | "supplemented" | "manual";
    confirmedAt?: string;
  };
};
export type QuestionCard = {
  knowledgeQuestionId?: string;
  category?: string;
  title?: string;
  phase?: "oral" | "written";
  answerMode?: AnswerMode;
  originalQuestion?: string;
  points?: { zh: string; en: string }[];
  id: string;
  zh: string;
  en: string;
  type: "history" | "personal" | "practice";
  priority: string;
  intent: string;
  logic: string[];
  english: string;
  chinese: string;
  tips: string[];
  sourceIds: string[];
  evidence: string[];
};
export type InterviewFlow = {
  overview: string;
  steps: {
    title: string;
    description: string;
    support?: { sourceId: string; quote: string }[];
    preparation: string;
    basis: "invitation" | "history" | "unknown";
    sourceIds: string[];
    materialIds: string[];
  }[];
  variations: string[];
};
export type Report = {
  formatVersion?: 4;
  documentPrefix?: string;
  programmeLabel?: string;
  writtenExam?: WrittenExam;
  productType?: ProductType;
  summaryQuestions?: KnowledgeQuestion[];
  id: string;
  version: number;
  title: string;
  programmeId: string;
  fictional: boolean;
  createdAt: string;
  knowledgeVersion: number;
  summary: string;
  priorities: string[];
  overview: string;
  // Optional only for persisted legacy reports. New generation/publication require it.
  interviewFlow?: InterviewFlow;
  themes: { name: string; intent: string; avoid: string }[];
  positioning: string;
  strengths: { title: string; evidence: string }[];
  core: QuestionCard[];
  extensions: {
    zh: string;
    en: string;
    intent: string;
    outline: string[];
    sourceIds: string[];
  }[];
  plan: { day: string; tasks: string[] }[];
  gaps: string[];
  sources: Source[];
  facts: { id: string; materialId: string; quote: string }[];
  checks: { name: string; passed: boolean; detail: string }[];
  model: string;
};
export type WrittenExam = {
  confirmation?: { note: string; scope: string; confirmedAt: string };
  status:
    | "present"
    | "absent"
    | "not_reported_for_session"
    | "conflicting"
    | "unknown";
  evidence: {
    sourceId: string;
    quote: string;
    finding: "present" | "absent";
    imageIndex?: number;
  }[];
  questions: {
    id: string;
    text: string;
    sourceIds: string[];
    completeness: "recall" | "partial";
    locations?: { sourceId: string; imageIndex: number }[];
  }[];
};
export type Job = {
  id: string;
  orderId: string;
  stage: string;
  status: string;
  attempts: number;
  nextRunAt?: number;
  error?: string;
  errorCode?: string;
  createdAt: string;
  updatedAt: string;
  events: { stage: string; at: string; detail: string }[];
  tokens?: number;
  reservedTokens?: number;
};
export type Feedback = {
  id: string;
  orderId: string;
  userId: string;
  type: string;
  message: string;
  status: string;
  reply?: string;
  createdAt: string;
};
export type Refund = {
  id: string;
  orderId: string;
  reason: string;
  status: string;
  amount: number;
  note?: string;
  createdAt: string;
};
export type Order = {
  productType?: ProductType;
  id: string;
  userId: string;
  programmeId: string;
  school: string;
  programmeName: string;
  status: string;
  paymentStatus: string;
  amount: number;
  testMode: boolean;
  fictional: boolean;
  createdAt: string;
  updatedAt: string;
  materialVersion: number;
  // Paid material edits stay private drafts until explicit owner /process submission.
  awaitingMaterials?: boolean;
  materials: Material[];
  job?: Job;
  report?: Report;
  reports?: Report[];
  feedbacks?: Feedback[];
  refunds?: Refund[];
};
export type Payment = {
  id: string;
  provider: "alipay";
  status: "pending" | "paid" | "closed" | "refunded" | "needs_review";
  amount: number;
  currency: "CNY";
  paymentHtml?: string;
  expiresAt: string;
  refundStatus?: string;
};
export type PaymentException = Payment & {
  orderId: string;
  refundRequestNo: string | null;
  updatedAt: string;
};
export type PublicSettings = {
  paymentMethods?: ("test" | "alipay")[];
  alipayConfigured?: boolean;
  alipayEnvironment?: "sandbox" | "production";
  paymentMode?: "live" | "test" | "unavailable";
  authMode?: "email" | "site";
  emailDeliveryConfigured?: boolean;
  localEmailPreview?: boolean;
  price: number;
  summaryPrice?: number;
  contact: string;
  serviceDescription: string;
  testPayments: boolean;
  providerConfigured: boolean;
  model: string;
};
export type User = {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
};
export type Bootstrap = {
  user: User | null;
  programmes: Programme[];
  settings: PublicSettings;
  orders: Order[];
  nextCursor?: string | null;
};
export type AdminData = {
  readiness?: OperationsReadiness;
  cacheMetrics?: CacheMetrics;
  programmes: Programme[];
  orders: Order[];
  jobs: Job[];
  feedbacks: Feedback[];
  refunds: Refund[];
  audits: {
    id: string;
    actor: string;
    action: string;
    target: string;
    createdAt: string;
  }[];
  settings: PublicSettings;
  paymentExceptions?: PaymentException[];
  stats: {
    paid: number;
    delivered: number;
    failed: number;
    refunds: number;
    sources: number;
    tokens: number;
    collections: number;
  };
};
export type ReadinessCheck = {
  configured: boolean;
  healthy: boolean | null;
  detail: string;
};
export type OperationsReadiness = {
  checks: Record<
    | "email"
    | "alipay"
    | "model"
    | "tikhub"
    | "parser"
    | "admin"
    | "publicHttps"
    | "encryption"
    | "storage"
    | "maintenance",
    ReadinessCheck
  >;
  testMode: boolean;
  backgroundProcessing: boolean;
  materialRetentionDays: number;
  orderTokenBudget: number;
  queue: { pending: number; running: number; blocked: number };
  maintenance: {
    fresh: boolean;
    startedAt: string | null;
    completedAt: string | null;
    lastFailure: string | null;
    counts: Record<string, unknown> | null;
  };
};
export type CacheMetrics = {
  uses: number;
  hits: number;
  firstCollections: number;
  requests: number;
  byProgrammeVersion: {
    programmeId: string;
    knowledgeVersion: number;
    uses: number;
    hits: number;
    firstCollectionUses: number;
  }[];
  collections: {
    programmeId: string;
    status: string;
    requests: number;
    knowledgeVersion: number | null;
  }[];
};
export type OrderHistory = { orders: Order[]; nextCursor: string | null };
