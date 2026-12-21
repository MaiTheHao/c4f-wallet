import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const featuresDir = path.join(root, 'e2e/features');
const specsDir = path.join(root, 'e2e/specs');

function collectTags(dir, extension) {
	const tags = new Set();
	for (const file of fs.readdirSync(dir)) {
		if (!file.endsWith(extension)) continue;
		const content = fs.readFileSync(path.join(dir, file), 'utf8');
		for (const match of content.matchAll(/@UC-\d+/g)) {
			tags.add(match[0]);
		}
	}
	return tags;
}

const featureTags = collectTags(featuresDir, '.feature');
const specTags = collectTags(specsDir, '.spec.ts');

const missingSpecs = [...featureTags].filter((tag) => !specTags.has(tag)).sort();
const orphanSpecs = [...specTags].filter((tag) => !featureTags.has(tag)).sort();
const matched = [...featureTags].filter((tag) => specTags.has(tag)).sort();

console.log(`Gherkin tags: ${featureTags.size}, Playwright tags: ${specTags.size}`);
console.log(`Matched: ${matched.length}/${featureTags.size}`);

if (missingSpecs.length > 0) {
	console.error(`Missing Playwright tests for: ${missingSpecs.join(', ')}`);
}
if (orphanSpecs.length > 0) {
	console.error(`Playwright tests without Gherkin spec: ${orphanSpecs.join(', ')}`);
}

if (missingSpecs.length > 0 || orphanSpecs.length > 0 || featureTags.size === 0) {
	process.exit(1);
}

console.log('Gherkin <-> Playwright traceability: 100% matched');
