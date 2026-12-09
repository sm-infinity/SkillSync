import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { db } from '../prisma/db.js';
import { logEvent } from '../lib/logger.js';

const catalog = [
  { category: 'Programming languages', skills: [
    ['C#', ['C Sharp']], ['Go', ['Golang']], ['Java', ['Java SE']], ['JavaScript', ['JS', 'ECMAScript']],
    ['Python', ['Py']], ['Rust', []], ['SQL', ['Structured Query Language']], ['TypeScript', ['TS']],
  ] },
  { category: 'Frontend development', skills: [
    ['Accessibility', ['a11y', 'Web Accessibility']], ['CSS', ['Cascading Style Sheets']], ['HTML', ['HTML5']],
    ['Next.js', ['NextJS', 'Next']], ['React', ['React.js', 'ReactJS']], ['Tailwind CSS', ['Tailwind']],
  ] },
  { category: 'Backend development', skills: [
    ['Express', ['Express.js', 'ExpressJS']], ['FastAPI', []], ['GraphQL', []], ['Node.js', ['Node', 'NodeJS']],
    ['REST APIs', ['REST API', 'RESTful APIs']], ['System Design', ['Distributed Systems Design']],
  ] },
  { category: 'Data and databases', skills: [
    ['Data Analysis', ['Data Analytics']], ['MongoDB', []], ['PostgreSQL', ['Postgres']], ['Redis', []],
  ] },
  { category: 'Cloud and operations', skills: [
    ['AWS', ['Amazon Web Services']], ['CI/CD', ['Continuous Integration', 'Continuous Delivery']],
    ['Docker', ['Containers']], ['Git', ['Version Control']], ['GitHub Actions', []], ['Kubernetes', ['K8s']], ['Linux', []],
  ] },
  { category: 'Artificial intelligence', skills: [
    ['Large Language Models', ['LLMs', 'Generative AI']], ['Machine Learning', ['ML']],
    ['Natural Language Processing', ['NLP']], ['PyTorch', ['Torch']], ['scikit-learn', ['Sklearn']], ['TensorFlow', ['TF']],
  ] },
  { category: 'Data science', skills: [
    ['NumPy', ['Numerical Python']], ['Pandas', ['Python Pandas']], ['Data Visualization', ['Data Viz']],
  ] },
  { category: 'Professional skills', skills: [
    ['Agile', ['Agile Methodologies']], ['Communication', ['Written Communication', 'Verbal Communication']],
    ['Problem Solving', ['Analytical Thinking']], ['Technical Writing', ['Technical Documentation']],
  ] },
] as const;

function normalize(value: string) {
  return value.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}

async function main() {
  let categoriesCreated = 0;
  let skillsCreated = 0;
  let aliasesCreated = 0;
  await db.transaction(async (tx) => {
    const existingCategories = await tx.orm.public.SkillCategory.all();
    const categoryIds = new Map(existingCategories.map((category) => [category.name, category.id]));
    const existingSkills = await tx.orm.public.Skill.all();
    const skillIds = new Map(existingSkills.map((skill) => [skill.normalized, skill.id]));
    const existingAliases = await tx.orm.public.SkillAlias.all();
    const aliasIds = new Map(existingAliases.map((alias) => [alias.normalized, alias.id]));

    for (const entry of catalog) {
      let categoryId = categoryIds.get(entry.category);
      if (!categoryId) {
        const category = await tx.orm.public.SkillCategory.create({ id: randomUUID(), name: entry.category });
        categoryId = category.id;
        categoryIds.set(category.name, category.id);
        categoriesCreated += 1;
      }
      for (const [name, aliases] of entry.skills) {
        const normalized = normalize(name);
        let skillId = skillIds.get(normalized);
        if (!skillId) {
          const skill = await tx.orm.public.Skill.create({ id: randomUUID(), name, normalized, categoryId });
          skillId = skill.id;
          skillIds.set(normalized, skill.id);
          skillsCreated += 1;
        }
        for (const alias of aliases) {
          const aliasNormalized = normalize(alias);
          if (aliasIds.has(aliasNormalized)) continue;
          const created = await tx.orm.public.SkillAlias.create({
            id: randomUUID(), skillId, alias, normalized: aliasNormalized,
          });
          aliasIds.set(aliasNormalized, created.id);
          aliasesCreated += 1;
        }
      }
    }
  });
  logEvent('info', 'skill_catalog.seed_completed', { categoriesCreated, skillsCreated, aliasesCreated });
}

try {
  await main();
} finally {
  await db.close();
}
