import type { Metadata } from 'next';
import { QuickSimulationWorkspace } from '@/components/quick-simulation/quick-simulation-workspace';

export const metadata: Metadata = {
  title: 'Simulasi Tabungan Nikah — when-ya',
  description:
    'Simulasi cepat perbandingan skenario statis vs strategi snowball pasca-cicilan, suntikan THR, side job, dan imbal hasil investasi.',
};

export default function QuickSimulationPage() {
  return <QuickSimulationWorkspace />;
}
