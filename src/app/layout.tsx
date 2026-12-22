import './globals.css';
import { Be_Vietnam_Pro, JetBrains_Mono } from 'next/font/google';
import { UIContextProvider } from '@/context/ui-context/UIContextProvider';

const beVietnamPro = Be_Vietnam_Pro({
	subsets: ['latin', 'vietnamese'],
	weight: ['400', '500', '600', '700', '800'],
	variable: '--font-sans',
	display: 'swap',
});

const jetbrains = JetBrains_Mono({
	subsets: ['latin', 'vietnamese'],
	variable: '--font-mono',
	display: 'swap',
});

const themeInitScript = `(function(){try{var t=localStorage.getItem('c4f-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function Layout({ children }: { children: React.ReactNode }) {
	return (
		<html lang='vi' className={`${beVietnamPro.variable} ${jetbrains.variable}`} suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
			</head>
			<body className='font-sans antialiased min-h-screen selection:bg-indigo-500/20 selection:text-inherit'>
				<UIContextProvider>{children}</UIContextProvider>
			</body>
		</html>
	);
}
