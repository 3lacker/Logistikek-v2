import type { Metadata } from 'next';
import { Geist, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { cn } from "src/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });

const jetbrainsMono = JetBrains_Mono({
    subsets: ['latin'],
    weight: ['400', '500', '600', '700'],
    variable: '--font-mono',
});

export const metadata: Metadata = {
    title: 'Logistikek Delivery Platform - Admin Console',
    description:
        'Complete operations and logistics management platform for courier and delivery agencies across Morocco.',
    openGraph: {
        title: 'Logistikek Delivery Platform - Admin Console',
        description:
            'Complete operations and logistics management platform for courier and delivery agencies across Morocco.',
        type: 'website',
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Logistikek Delivery Platform - Admin Console',
        description:
            'Complete operations and logistics management platform for courier and delivery agencies across Morocco.',
    },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="fr" className={cn(jetbrainsMono.variable, "font-sans", geist.variable)}>
            <body className="font-sans antialiased" suppressHydrationWarning>
                <TooltipProvider>
                    {children}
                    <Toaster position="top-right" richColors />
                </TooltipProvider>
            </body>
        </html>
    );
}
