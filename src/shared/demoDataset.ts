import type { HistoricalCase, SupportTicketInput } from './types';

export const SYNTHETIC_HISTORICAL_CASES: HistoricalCase[] = [
  {
    ticket_id: 'T001',
    customer_ref: 'CUST-NX-101',
    product: 'Mobile Application',
    product_version: '2.1',
    issue_category: 'Payment',
    issue_description:
      'Customer reported that their bank account was debited for an order, but the NexaCart Mobile Application still shows Payment Pending with no order confirmation.',
    attempted_actions:
      'Checked customer order view; verified original payment gateway transaction ID and executed payment-order reconciliation job.',
    resolution_status: 'resolved',
    resolution_notes:
      'Gateway capture succeeded while webhook callback was delayed. Verifying the original gateway transaction and triggering reconciliation confirmed the order cleanly without charging the customer again.',
    resolution_verified: true,
    customer_feedback: 'Order confirmed within 5 minutes without duplicate charges.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T002',
    customer_ref: 'CUST-NX-102',
    product: 'Mobile Application',
    product_version: '2.1',
    issue_category: 'Payment',
    issue_description:
      'Customer saw Payment Pending in the app even though bank SMS showed a completed debit, and asked whether to pay again.',
    attempted_actions:
      'Advised the customer to repeat the payment attempt on checkout before checking the payment gateway ledger.',
    resolution_status: 'failed',
    resolution_notes:
      'UNSUCCESSFUL AND UNNECESSARY ACTION: Repeating the payment resulted in a second authorization charge and forced a multi-day refund dispute. Never instruct customers to retry payment while an original gateway authorization is pending reconciliation.',
    resolution_verified: true,
    customer_feedback: 'Frustrated by double charge on card statement.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T003',
    customer_ref: 'CUST-NX-103',
    product: 'Web Storefront',
    product_version: '3.4',
    issue_category: 'Order Sync',
    issue_description:
      'Delayed order confirmation email and pending order screen after 3D-Secure card verification completed.',
    attempted_actions:
      'Verified payment gateway settlement status and ran order-payment webhook reconciliation.',
    resolution_status: 'resolved',
    resolution_notes:
      '3DS callback arrived out of order. Reconciling order state against the verified gateway transaction idempotency key confirmed the order immediately.',
    resolution_verified: true,
    customer_feedback: 'Received confirmation email right after support verified the transaction.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T004',
    customer_ref: 'CUST-NX-104',
    product: 'Checkout API',
    product_version: '2.0',
    issue_category: 'Payment',
    issue_description:
      'Merchant reported two pending authorizations appearing for a single customer checkout attempt after network timeout.',
    attempted_actions:
      'Issued an immediate manual full refund on the first transaction before the gateway settlement batch closed.',
    resolution_status: 'failed',
    resolution_notes:
      'UNSUCCESSFUL ACTION: Issuing a manual refund against an unsettled authorization failed reconciliation and left the merchant ledger out of balance. Correct procedure is to void the uncaptured authorization or wait for automatic expiry.',
    resolution_verified: true,
    customer_feedback: 'Accounting reconciliation took 4 extra days to untangle.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T005',
    customer_ref: 'CUST-NX-105',
    product: 'Mobile Application',
    product_version: '2.1',
    issue_category: 'Authentication',
    issue_description:
      'User repeatedly logged out with invalid token error immediately after signing in via SSO on iOS.',
    attempted_actions:
      'Revoked stale device OAuth refresh token on server and asked user to sign back in once.',
    resolution_status: 'resolved',
    resolution_notes:
      'Mobile app v2.1 cached an expired refresh token across app updates. Server-side token revocation forced clean token issuance and resolved the login loop.',
    resolution_verified: true,
    customer_feedback: 'Login worked immediately after token reset.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T006',
    customer_ref: 'CUST-NX-106',
    product: 'Merchant Dashboard',
    product_version: '3.4',
    issue_category: 'Authentication',
    issue_description:
      'Store managers get logged out every 15 minutes while editing product catalogs in Safari.',
    attempted_actions:
      'Cleared browser cookies and tested incognito session; escalated cookie SameSite header diagnostic to platform engineering.',
    resolution_status: 'unresolved',
    resolution_notes:
      'UNRESOLVED: Clearing cookies only temporarily mitigated the symptom for 2 hours. Root cause appears tied to Safari ITP cookie partitioning; awaiting backend engineering patch.',
    resolution_verified: false,
    customer_feedback: 'Still experiencing periodic logouts when switching tabs.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T007',
    customer_ref: 'CUST-NX-107',
    product: 'Checkout API',
    product_version: '2.0',
    issue_category: 'Refund',
    issue_description:
      'Customer claimed a promised refund had not arrived after 6 business days despite dashboard showing Refunded.',
    attempted_actions:
      'Retrieved Acquirer Reference Number (ARN) from gateway settlement batch and shared bank trace instructions with customer.',
    resolution_status: 'resolved',
    resolution_notes:
      'Refund settled cleanly on Day 2 in NexaCart batch #8841; issuing bank posting was delayed. Providing the ARN allowed the customer bank to locate the credit.',
    resolution_verified: true,
    customer_feedback: 'Bank located the refund within an hour using the ARN.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T008',
    customer_ref: 'CUST-NX-108',
    product: 'Web Storefront',
    product_version: '3.4',
    issue_category: 'Delivery',
    issue_description:
      'Shipment tracking page stuck on Label Created for 48 hours across multiple regional orders.',
    attempted_actions:
      'Triggered an immediate bulk manual re-sync of 500 tracking webhooks to the carrier API.',
    resolution_status: 'failed',
    resolution_notes:
      'UNSUCCESSFUL ACTION: Bulk manual re-sync hit the carrier API rate limit (HTTP 429) and dropped subsequent tracking updates for 3 hours. Must use rate-limited queue backoff instead of bulk immediate sync.',
    resolution_verified: true,
    customer_feedback: 'Tracking delays worsened during the afternoon.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T009',
    customer_ref: 'CUST-NX-109',
    product: 'Notification Service',
    product_version: '1.9',
    issue_category: 'Delivery',
    issue_description:
      'Carrier tracking events delayed for express shipments when webhook bursts exceed carrier quota.',
    attempted_actions:
      'Enabled staggered exponential-backoff polling queue for affected tracking batch and verified delivery milestones.',
    resolution_status: 'resolved',
    resolution_notes:
      'Queued backoff stayed under carrier rate limits and backfilled all missing transit scans cleanly within 20 minutes.',
    resolution_verified: true,
    customer_feedback: 'Tracking updates resumed accurately.',
    synthetic_demo: true,
  },
  {
    ticket_id: 'T010',
    customer_ref: 'CUST-NX-110',
    product: 'Mobile Application',
    product_version: '2.0',
    issue_category: 'Authentication',
    issue_description:
      'Customer unable to sign in using FaceID after resetting account password on web.',
    attempted_actions:
      'Advised customer to reinstall the mobile app without revoking biometric key binding.',
    resolution_status: 'unresolved',
    resolution_notes:
      'UNRESOLVED: Reinstalling did not clear the iOS keychain biometric token mismatch on v2.0. Ticket awaits user confirmation after manual biometric toggle reset.',
    resolution_verified: false,
    customer_feedback: 'Customer has not replied yet.',
    synthetic_demo: true,
  },
];

export const SAMPLE_DEMO_TICKET: SupportTicketInput = {
  customer_id: 'C014',
  product: 'Mobile Application',
  product_version: '2.1',
  issue_category: 'Payment',
  priority: 'High',
  channel: 'Email',
  previous_actions: 'Restarted the application and checked transaction history.',
  issue_description:
    'My bank shows that payment was successful, but the application still displays payment pending. I have not received an order confirmation.',
};

export const FOLLOWUP_DEMO_TICKET: SupportTicketInput = {
  customer_id: 'C019',
  product: 'Mobile Application',
  product_version: '2.1',
  issue_category: 'Payment',
  priority: 'High',
  channel: 'Live Chat',
  previous_actions: 'Checked order screen and refreshed the checkout page once.',
  issue_description:
    'Card was charged by my bank 10 minutes ago during checkout on Mobile App 2.1, but the order still reads Payment Pending and I got no confirmation.',
};
