// @ts-check
import starlight from '@astrojs/starlight'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

// The pull request preview builds under another base path.
const base = process.env.SITE_BASE ?? '/satisfier/'

export default defineConfig({
	site: 'https://cyberuni.github.io',
	base,
	server: { open: base },
	vite: { plugins: [tailwindcss()] },
	integrations: [
		starlight({
			title: 'satisfier',
			description: 'Check a value against a loose expectation: values, RegExps and predicates.',
			favicon: '/img/logo.svg',
			logo: {
				light: './src/assets/logo-light.svg',
				dark: './src/assets/logo-dark.svg',
				alt: 'satisfier',
			},
			social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/cyberuni/satisfier' }],
			customCss: ['./src/styles/global.css'],
			sidebar: [
				{ label: 'Overview', link: '/' },
				{ label: 'API reference', slug: 'reference' },
				{ label: 'How values match', slug: 'matching' },
			],
		}),
	],
})
