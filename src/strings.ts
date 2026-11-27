/** All UI strings live here, ready for a Kiswahili translation (add an `sw` object with the same keys). */
export const en = {
  appName: 'ROCK Rental',
  propertyName: 'ROCK Apartments',
  status: {
    paid: 'Paid', partial: 'Partial', unpaid: 'Unpaid', overdue: 'Overdue', awaiting: 'Awaiting verification',
    vacant: 'Vacant', reserved: 'Reserved', pending: 'Pending approval',
  },
  awaitingTenant: 'Awaiting landlord confirmation',
  launcher: {
    title: 'ROCK Rental prototype', subtitle: 'Rent collection and property management for ROCK Apartments, Nairobi.',
    chooseApp: 'Choose an app', web: 'Web app', webHint: 'Landlord, caretaker and platform admin at desktop width',
    mobile: 'Mobile app', mobileHint: 'Tenant, caretaker and landlord in a phone frame', chooseRole: 'Choose a role',
    note: 'Front-end prototype. All data is mock data kept in this browser. Today in the demo is 03/12/2026 10:00 EAT.',
  },
  roles: { tenant: 'Tenant', caretaker: 'Caretaker', landlord: 'Landlord', admin: 'Platform admin' },
  demo: {
    button: 'Demo', title: 'Demo controls', switchRole: 'Switch role and app', reset: 'Reset demo data', resetConfirm: 'Reset all demo data back to the start?',
    offline: 'Go offline', timeTravel: 'Time travel', plus5h: '+5 hours', plus3d: '+3 days', jan1: 'Jump to 1 January 2027', jan6: 'Jump to 6 January 2027',
    smsOutbox: 'Show SMS outbox', tenantAs: 'Tenant persona', now: 'Demo time',
  },
  offline: { blocked: "You're offline. Connect to submit.", banner: (n: number) => `Offline · ${n} item${n === 1 ? '' : 's'} waiting to sync` },
  pay: {
    title: 'Pay rent', howTo: 'How to pay', paybill: 'Paybill', account: 'Account', amount: 'Amount', copy: 'Copy', copied: 'Copied',
    steps: ['Open M-Pesa on your phone', 'Lipa na M-Pesa → Pay Bill', 'Business number: 123456', 'Account number: your unit (for example A12)', 'Enter the amount and your M-Pesa PIN', 'Wait for the confirmation SMS'],
    iHavePaid: 'I have paid', pasteTitle: 'Paste the M-Pesa message', pasteHint: 'Copy the confirmation SMS from M-Pesa and paste it here.',
    paste: 'Paste', useExample: 'Use example SMS', read: 'Read message', review: 'Check the details', submit: 'Submit payment',
    submittedTitle: 'Received', submittedBody: 'Mary (landlord) will confirm it against the bank statement, usually within 2 days.',
    viewStatement: 'View my statement', manualTitle: "We couldn't read that message", manualHint: 'Type the details from your M-Pesa SMS instead.',
    accountMismatch: (a: string, u: string) => `Account ${a} does not match your unit ${u}. Check before submitting.`,
    otherBusiness: 'This message was paid to a different business.',
  },
  privacy: {
    title: 'Your privacy', body: [
      'ROCK Rental keeps your name, phone number, ID number, unit, payments and issues so your landlord can manage your tenancy.',
      'Your ID number is only visible in full to the landlord. Caretakers see the last 4 digits.',
      'We never hold your money. Payments go straight to the property\'s bank paybill.',
      'We keep financial records for 7 years as the law requires. You can ask for a copy of your data at any time.',
    ], accept: 'I understand',
  },
  caretakerLock: 'Only the landlord can verify payments.',
  neverDeleted: 'Financial records are never deleted or edited. Corrections are reversals or credit notes, each with a reason.',
};
export const t = en;
export type Strings = typeof en;
