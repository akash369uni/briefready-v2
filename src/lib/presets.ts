export interface JudgePreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  requestText: string;
  suggestedReply?: string;
  suggestedReply2?: string;
}

export const JUDGE_PRESETS: JudgePreset[] = [
  {
    id: 'vague-worked-example',
    name: '1. Vague Request (Plan Example)',
    badge: 'Tests Proof Check + Gaps',
    description:
      'Matches the Round 1 Plan worked example. Shows Confirmed ("website"), Unclear ("modern", "quickly"), and Missing items.',
    requestText: 'Build a modern website quickly',
    suggestedReply:
      'We need 4 pages: Home, Services, Pricing, and Contact form. Please launch by May 15. We will provide all text and images. Approved once it is live on our domain and passes mobile testing. Budget is $1,500. For style, we like stripe.com and linear.app.',
    suggestedReply2:
      'One quick addition—can we also add user accounts, an admin dashboard, and Stripe payment checkout? And actually we need it ready within 3 days for a $900 budget.',
  },
  {
    id: 'contradictory-request',
    name: '2. Contradictory Request',
    badge: 'Tests Conflict Detector',
    description:
      'Contains clashing timelines, conflicting budgets, and a static-vs-dashboard scope contradiction.',
    requestText:
      'Hi! We need a simple one-page static site with user accounts and an admin dashboard. Please launch by this Friday, though our team can take 6 weeks for the full rollout. Budget is $400 max, or around $2,500 if needed. Make it clean and professional.',
    suggestedReply:
      'Sorry for the confusion—let us target May 20 as the single launch date with a $2,500 budget cap, and include user accounts + admin dashboard. We will provide all copy and brand assets.',
  },
  {
    id: 'agency-handoff',
    name: '3. Messy Chat Request',
    badge: 'Real Freelance Scenario',
    description:
      'A realistic informal WhatsApp/Slack message with partial details, vague urgency, and missing ownership.',
    requestText:
      'Hey Akash, my bakery needs an e-commerce store ASAP! Customers should be able to browse cakes, pick delivery dates, and pay online. Keep it sleek and affordable. Let me know when we can start.',
    suggestedReply:
      'Target launch is June 10. Budget is $2,000. We will supply cake photos and menu text. Done when Stripe checkout works and order emails arrive. We like magnolia.com for style.',
    suggestedReply2:
      'Also let us add a real-time chat widget and multi-language support. Can we shrink the budget to $1,200?',
  },
  {
    id: 'well-scoped',
    name: '4. Well-Scoped Brief',
    badge: 'High Readiness (80%+)',
    description:
      'Demonstrates how a clear client request scores high Readiness with verified quotes across categories.',
    requestText:
      'We need a 5-page marketing website (Home, About, Features, Pricing, Contact form) built and deployed on Vercel by June 15. We will provide all copy and brand images by June 1. Budget is $3,000. Success means all 5 pages match our Figma design and pass mobile QA. I will review drafts every Tuesday.',
  },
];
