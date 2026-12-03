export const site = {
  name: 'TravCRM',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://travcrm.com',
  login: process.env.NEXT_PUBLIC_CRM_URL || 'https://travcrm-ten.vercel.app',
  phone: '+91 91033 21565',
  phoneHref: 'tel:+919103321565',
  email: 'contact@travcrm.com',
  headline: 'CRM software built',
  heroEmphasis: 'for travel companies.',
  heroDescription: 'CRM software for travel agencies and tour operators. Manage your sales, bookings, suppliers, and customer service in one connected workspace.',
};

export const navigation = [
  { label: 'Product', href: '#product' },
  { label: 'Workflow', href: '#workflow' },
  { label: 'Stories', href: '#stories' },
  { label: 'Team', href: '#team' },
];

export const steps = [
  { id: 'enquiries', label: 'Sales & quotations', title: 'Give your\nsales team', emphasis: 'a clearer workspace.', description: 'Manage enquiries, customer preferences, follow-ups, and quotation revisions together. Help your consultants prepare branded proposals and track the next action.', detail: 'Enquiries · Follow-ups · Itinerary PDFs' },
  { id: 'operations', label: 'Book & coordinate', title: 'Every\nmoving part.', emphasis: 'One shared picture.', description: 'Confirm the booking, coordinate stays and transport, and keep supplier readiness in view. Your team knows what’s confirmed and what still needs attention.', detail: 'Bookings · Suppliers · Vouchers' },
  { id: 'portal', label: 'Customer service', title: 'Your customers,\ninformed.', emphasis: 'Your team, connected.', description: 'Give your agency’s customers a secure trip portal for confirmed itineraries, payment balances, vouchers, and document requests. Your staff manages it from the booking workspace.', detail: 'Customer portal · Documents · Payment balance' },
] as const;

export const features = [
  { icon: 'people', title: 'From enquiry to proposal', text: 'Keep customer preferences, follow-ups, and branded itineraries together. Give every consultant a clear next step.' },
  { icon: 'check', title: 'Your team, in sync', text: 'Coordinate bookings, suppliers, and payments in one workspace, with clear owners for the work ahead.' },
  { icon: 'link', title: 'A simpler customer handover', text: 'Share itineraries, vouchers, and payment balances through your agency’s secure portal. Collect documents in the same place.' },
] as const;

export const stories = [
  { type: 'Tour operator', title: 'From a custom request to a trip that’s ready.', location: 'Tailor-made holidays', code: 'TAILOR-MADE', problem: 'A family itinerary changes several times. Prices, inclusions, and hotel choices need to stay together.', workflow: 'Keep the enquiry and quotation revisions in one place, then confirm the agreed version into a booking.', outcome: 'The team works from the confirmed plan instead of piecing together different proposal versions.', illustration: 'mountains' },
  { type: 'Travel agency', title: 'A clearer handover from sales to operations.', location: 'Agency operations', code: 'TEAM TRAVEL', problem: 'Sales has the traveller’s preferences. Operations needs the final stays, transfers, and supplier details.', workflow: 'Use the confirmed booking, assignments, supplier readiness, and issued vouchers as the shared handover.', outcome: 'Everyone can see the trip details and the remaining work before departure.', illustration: 'route' },
  { type: 'Group-trip organiser', title: 'One trip link. Fewer scattered documents.', location: 'Group departures', code: 'GROUP JOURNEYS', problem: 'Passenger documents and itinerary questions arrive across several conversations.', workflow: 'Share the customer trip portal and request the required documents for the booking’s travellers.', outcome: 'Travellers have a single place to check their plan and upload requested documents.', illustration: 'tickets' },
] as const;

export const team = [
  { role: 'Product & travel workflows', initial: 'P', description: 'Shaping the details from enquiry to departure.' },
  { role: 'Engineering & experience', initial: 'E', description: 'Building a workspace your team can depend on.' },
  { role: 'Customer support', initial: 'C', description: 'Helping travel teams find their way around.' },
];

export const faqs = [
  { question: 'Who is TravCRM for?', answer: 'TravCRM is a SaaS CRM platform for travel agencies, tour operators, and travel companies. We provide the software your team uses to manage sales and operations; we do not sell holidays or operate tours.' },
  { question: 'What will we see in the demo?', answer: 'We’ll walk through an enquiry, a quotation, a confirmed booking, supplier coordination, and the traveller portal. Tell us about your workflow in the request form so we can focus on what matters to your team.' },
  { question: 'Can we create branded itinerary PDFs?', answer: 'Yes. TravCRM supports day plans, stays, price lines, quotation revisions, and configurable PDF layouts with your company’s branding.' },
  { question: 'What can travellers do in the customer portal?', answer: 'They can view the confirmed itinerary, recorded payment balance, and issued vouchers, and upload documents requested by your team. Online payments and passenger self-editing are not currently part of the portal.' },
  { question: 'Can we discuss pricing and getting started?', answer: 'Yes. Request a demo or contact our team to discuss your requirements, available plans, and onboarding. The demo request does not create a subscription.' },
  { question: 'Are the stories on this page real customer testimonials?', answer: 'The current stories are clearly labelled illustrative examples of travel workflows. The team profiles are placeholders. Real customer stories and team biographies will be added when approved.' },
];
