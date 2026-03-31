import type { Metadata } from 'next';
import { HomePageClient } from '@/components/home/HomePageClient';

export const metadata: Metadata = {
  title: 'VMOneHub | Your All-in-One Business Operating System',
  description:
    'VMOneHub unifies billing, tasks, teams, and operations into one modern business OS. Explore BillX, TaskX, and the upcoming ERPX ecosystem.',
};

export default function HomePage() {
  return <HomePageClient />;
}
