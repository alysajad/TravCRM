import { Navigation } from '../components/Navigation';
import { Brand, Icon } from '../components/Icons';
import { ProductPreview, PortalPreview } from '../components/ProductPreview';
import { Showcase } from '../components/Showcase';
import { Motion } from '../components/Motion';
import { Terrain } from '../components/Terrain';
import { WorkflowVisual } from '../components/WorkflowVisual';
import { FeatureCards } from '../components/FeatureCards';
import { StoriesCarousel } from '../components/StoriesCarousel';
import { ContactBackdrop } from '../components/ContactBackdrop';
import { DemoForm } from '../components/DemoForm';
import { demoConfigured } from '../lib/demo';
import { site, steps, features, stories, team, faqs, navigation } from '../lib/content';

export default function Home() {
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Navigation />
    <main id="main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy"><h1 id="hero-title"><span className="hero-serif">{site.headline}</span><br /><span>{site.heroEmphasis}</span></h1><p>{site.heroDescription}</p><div className="hero-actions"><a className="button button-dark" href="#demo">Book a demo</a><a className="button button-outline" href={site.phoneHref}>Talk to sales</a></div></div>
        <Terrain />
        <Showcase>{[
          <div className="hero-product-composition" key="enquiries"><ProductPreview hero /><div className="hero-portal-overlay"><PortalPreview /></div></div>,
          <ProductPreview view="operations" hero key="operations" />,
          <div className="hero-portal-full" key="portal"><div className="hero-portal-copy"><span className="eyebrow">THE CUSTOMER TRIP PORTAL</span><h3>Your agency’s portal.<br /><em>For your customers.</em></h3><p>Itinerary, vouchers, payment balance, and requested documents. One secure link.</p><a className="text-link" href="#workflow">Explore the workflow <span>↗</span></a></div><ProductPreview view="portal" /></div>,
        ]}</Showcase>
        <div className="audience-strip"><span>CRM SOFTWARE FOR<br />TRAVEL BUSINESSES</span><div><Icon name="globe" /> Travel agencies</div><div><Icon name="plane" /> Tour operators</div><div><Icon name="people" /> Group-trip organisers</div></div>
      </section>

      <section className="problem section-shell" id="product" aria-labelledby="problem-title">
        <div className="section-heading" data-reveal><span className="eyebrow">YOUR BUSINESS HAS A LOT OF MOVING PARTS</span><h2 id="problem-title">Your travel company deserves<br /><span>more than another spreadsheet.</span></h2><p>The enquiry is in one chat. The quote is in another folder.<br className="desktop-break" /> And someone is still looking for the hotel confirmation.</p></div>
        <div className="problem-composition" data-reveal><div className="scattered-note note-chat"><span className="note-label"><Icon name="people" size={14} /> The group chat</span><p>“Which itinerary did<br />we finally confirm?”</p><span className="note-time">11:42 AM <span>✓✓</span></span></div><div className="scattered-note note-sheet"><span className="note-label"><Icon name="grid" size={14} /> Bookings final v3.xlsx</span><div className="sheet-lines"><span>Hotel</span><span>Payment</span><span>Status</span><span>Lakeview</span><span>₹12,000</span><span>Check?</span><span>Mountain stay</span><span>Not recorded</span><span>Pending</span></div></div><div className="scattered-note note-document"><Icon name="document" size={28} /><span>Kashmir itinerary<br /><b>Final version.pdf</b></span></div><span className="problem-path" aria-hidden="true" /><div className="one-workspace"><Brand compact /><span>One workspace.<br /><strong>Everyone on the same page.</strong></span><Icon name="check" size={26} /></div></div>
      </section>

      <section className="solution section-shell" aria-labelledby="solution-title"><div className="section-heading" data-reveal><span className="eyebrow">ONE PLATFORM, FROM SALES TO OPERATIONS</span><h2 id="solution-title">Connect your departments.<br /><span>Bring your business together.</span></h2></div><div className="solution-grid">{[
        { icon: 'document', title: 'Manage your sales', text: 'Turn traveller preferences into considered itineraries and clear quotations.', label: 'ENQUIRIES & QUOTATIONS' },
        { icon: 'hotel', title: 'Coordinate operations', text: 'Keep bookings, stays, transport, and supplier confirmations connected.', label: 'BOOKINGS & OPERATIONS' },
        { icon: 'globe', title: 'Support your customers', text: 'Share the trip essentials in one place, from vouchers to document requests.', label: 'THE CUSTOMER TRIP PORTAL' },
      ].map(item => <article className="solution-card" key={item.title} data-reveal><span className="card-icon"><Icon name={item.icon} size={30} /></span><h3>{item.title}</h3><p>{item.text}</p><span className="card-bottom-label">{item.label}</span></article>)}</div></section>

      <section className="workflow" id="workflow" aria-label="How travel companies use TravCRM"><div className="workflow-sticky"><nav className="workflow-index" aria-label="Trip workflow stages">{steps.map((step, index) => <a key={step.id} href={`#${step.id}`} data-step={index}><span className="workflow-tick" /><span>0{index + 1}</span><span className="sr-only">{step.label}</span></a>)}</nav><div className="workflow-panels">{steps.map((step, index) => <article className="workflow-panel" id={step.id} key={step.id}><div className="workflow-copy"><span className="eyebrow">0{index + 1} / {step.label}</span><h2>{step.title}<br /><span>{step.emphasis}</span></h2><p>{step.description}</p><div className="workflow-detail">{step.detail}</div></div><WorkflowVisual stage={step.id} /></article>)}</div></div></section>

      <section className="features section-shell" id="features" aria-labelledby="features-title"><div className="section-heading" data-reveal><h2 id="features-title">Give your travel team<br /><span>a clearer way to work.</span></h2></div><FeatureCards features={features} /><a className="button button-outline" href="#demo">See it in a demo</a></section>

      <section className="stories" id="stories" aria-labelledby="stories-title"><StoriesCarousel stories={stories} /></section>

      <section className="team-section section-shell" id="team" aria-labelledby="team-title"><div className="team-intro" data-reveal><div><span className="eyebrow">THE PEOPLE BEHIND THE PRODUCT</span><h2 id="team-title">The people behind<br /><span>your CRM software.</span></h2></div><p>Product, engineering, and support for your business.<br /><span className="example-disclosure">Team profiles below are POC placeholders.</span></p></div><div className="team-grid">{team.map(person => <article className="team-card" key={person.initial} data-reveal><div className={`team-portrait team-portrait-${person.initial}`} aria-hidden="true"><span>{person.initial}</span><div className="portrait-orbit" /></div><div className="team-meta"><span className="eyebrow">PROFILE PLACEHOLDER</span><h3>{person.role}</h3><p>{person.description}</p></div></article>)}</div></section>

      <div className="contact-block"><ContactBackdrop />
      <section className="demo-section" id="demo" aria-labelledby="demo-title"><div className="demo-layout section-shell"><div className="demo-copy" data-reveal><span className="eyebrow">SEE TRAVCRM AT WORK</span><h2 id="demo-title">Your agency’s workflow.<br /><span>In one connected CRM.</span></h2><p>Get a software demo for your travel company.<br />Explore the tools your team will use every day.</p><div className="demo-contact"><a href={site.phoneHref}><Icon name="phone" size={19} /><span><small>GIVE US A CALL</small>{site.phone}</span></a><a href={`mailto:${site.email}`}><Icon name="document" size={19} /><span><small>DROP US A LINE</small>{site.email}</span></a></div></div><DemoForm configured={demoConfigured()} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ''} /></div></section>

      <section className="faq-section section-shell" id="faq" aria-labelledby="faq-title"><div className="faq-heading"><span className="eyebrow">ANY QUESTIONS?</span><h2 id="faq-title">A little more<br /><span>about TravCRM.</span></h2></div><div className="faq-list">{faqs.map(faq => <details className="faq-item" key={faq.question}><summary>{faq.question}<span><Icon name="plus" size={20} /></span></summary><p>{faq.answer}</p></details>)}</div></section>
      </div>
    </main>
    <footer className="footer-shell"><ContactBackdrop still /><div className="footer-inner"><div className="footer-top"><a href="#" aria-label="TravCRM home"><Brand /></a></div><div className="footer-columns">
      <div><h3>Sitemap</h3><a href="#">Home</a>{navigation.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</div>
      <div><h3>Product</h3><a href="#enquiries">Sales &amp; enquiries</a><a href="#operations">Booking operations</a><a href="#portal">Customer portal</a><a href="#features">Product features</a></div>
      <div><h3>Help &amp; privacy</h3><a href="#faq">Common questions</a><a href="#privacy">How we use your details</a><a href={`mailto:${site.email}`}>Email our team</a><a href={site.login}>Log in to TravCRM</a></div>
      <div className="footer-connect"><h3>Connect</h3><a href={site.phoneHref}>{site.phone}</a><a href={`mailto:${site.email}`}>{site.email}</a><a className="button button-dark" href="#demo">Book a demo</a><a className="button button-outline" href={site.phoneHref}>Talk to sales</a></div>
      </div><div className="privacy-note" id="privacy"><h3>Your details, with care</h3><p>When you request a demo, we email your details to the TravCRM sales team to respond to your enquiry. We use Resend for delivery and Cloudflare Turnstile to prevent spam. No newsletter subscription is created. Contact <a href={`mailto:${site.email}`}>{site.email}</a> to request deletion.</p></div><div className="footer-bottom"><span>© {new Date().getFullYear()} TravCRM</span><span>Software for the business of travel.</span><a href="#">Back to top ↑</a></div></div></footer>
    <Motion />
  </>;
}
