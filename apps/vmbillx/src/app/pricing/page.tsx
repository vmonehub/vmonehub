import { Metadata } from 'next';
import Link from 'next/link';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { MarketingFooter } from '@/components/layout/MarketingFooter';
import { Button } from '@/components/ui/Button';
import { Check } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Pricing | VmBillX Subscription Plans & Features',
  description: 'Discover simple, transparent pricing for VmBillX. Choose from Starter, Standard, or Premium plans designed to scale with your business.',
  openGraph: {
    title: 'VmBillX Pricing Plans',
    description: 'Cost-effective GST billing software with powerful inventory management.',
  },
};

const plans = [
  {
    name: 'Starter',
    description: 'Perfect for small retail shops getting started',
    price: '₹1,999 /yr',
    features: ['1 Business Account', 'Web & Desktop Access Only', 'GST Invoicing', 'Basic Inventory', 'WhatsApp Sharing'],
    color: 'slate',
  },
  {
    name: 'Standard',
    description: 'For growing businesses with dedicated staff',
    price: '₹4,999 /yr',
    features: ['1 Business + 1 CA Account', 'Mobile (iOS & Android), Web, Desktop', 'Unlimited GST Returns', 'Up to 3 Users', 'Purchase Management'],
    popular: true,
    color: 'teal',
  },
  {
    name: 'Premium',
    description: 'Complete suite for multi-branch empires',
    price: '₹6,999 /yr',
    features: ['2 Businesses + 1 CA Account', 'Mobile (iOS & Android), Web, Desktop', 'Unlimited Users', 'Premium Website Builder', 'Priority Support'],
    color: 'indigo',
  },
  {
    name: 'Enterprise',
    description: 'Custom solutions for large scale operations',
    price: 'Custom',
    features: ['Custom Business & CA Accounts', 'Dedicated Account Manager', 'Custom Integrations', 'On-premise Deployment', '24/7 Phone Support'],
    color: 'slate',
  },
];

export default function PricingPage() {
  return (
    <div className="theme-light min-h-[100dvh] flex flex-col bg-slate-50 text-slate-900">
      <MarketingNavbar />
      
      <main className="flex-1 pt-32 pb-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-20 max-w-3xl mx-auto">
            <span className="text-teal-600 font-bold uppercase tracking-widest text-xs mb-3 block">Simple Pricing</span>
            <h1 className="text-5xl md:text-6xl font-black tracking-tight text-slate-900">
              Plans that scale<br />with your growth
            </h1>
            <p className="text-slate-500 mt-6 text-xl">
              No hidden fees. No setup costs. Try for free and upgrade when you're ready.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-7xl mx-auto">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`relative bg-white rounded-3xl border ${plan.popular ? 'border-teal-500 shadow-2xl shadow-teal-500/10 scale-105 z-10' : 'border-slate-200 shadow-sm hover:shadow-xl'} p-8 flex flex-col transition-all duration-300`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-teal-500 text-white font-bold text-xs tracking-widest uppercase px-4 py-1.5 rounded-full shadow-lg">
                    Most Popular
                  </div>
                )}
                <div className="mb-8">
                  <h3 className="text-2xl font-black text-slate-900 mb-2">{plan.name}</h3>
                  <p className="text-slate-500 text-sm">{plan.description}</p>
                </div>
                <div className="mb-8 pb-8 border-b border-slate-100">
                  <span className="text-4xl font-black text-slate-900">{plan.price}</span>
                </div>
                <ul className="space-y-4 mb-10 flex-1">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <Check className={`w-5 h-5 shrink-0 ${plan.popular ? 'text-teal-500' : 'text-slate-400'}`} />
                      <span className="text-slate-600 text-sm font-medium">{feature}</span>
                    </li>
                  ))}
                </ul>
                {plan.name === 'Enterprise' ? (
                  <div className="mt-auto flex flex-col items-center gap-4">
                    <div className="text-center text-sm font-medium text-slate-600 bg-slate-50 px-4 py-3 rounded-lg w-full border border-slate-100">
                      Contact <a href="mailto:sales@vmonehub.com" className="text-teal-600 hover:underline">sales@vmonehub.com</a><br/>
                      or call <a href="tel:9442317887" className="text-teal-600 hover:underline">9442317887</a>
                    </div>
                    <Link href="mailto:sales@vmonehub.com" className="w-full block">
                       <Button 
                          variant="outline"
                          className="w-full text-base font-bold py-6 rounded-xl bg-slate-900 border-none text-white hover:bg-slate-800 hover:text-white"
                       >
                         Contact Sales
                       </Button>
                    </Link>
                  </div>
                ) : (
                  <Link href="/auth/login" className="mt-auto block">
                     <Button 
                        variant={plan.popular ? 'cosmos' : 'outline'} 
                        className="w-full text-base font-bold py-6 rounded-xl"
                     >
                       {plan.price === 'Free Trial' ? 'Start Free' : 'Get Started'}
                     </Button>
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
