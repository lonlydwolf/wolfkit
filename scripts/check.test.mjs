import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  checkRepo,
  extractH2Sections,
  extractHeadingIds,
  extractMarkdownLinks,
  findEmDashes,
  maskInlineCodeSpans,
  slugifyHeading,
} from './check.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function writeFiles(rootDir, files) {
  for (const [relPath, content] of Object.entries(files)) {
    const absPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, 'utf8');
  }
}

function withFixture(overrides, fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wolfkit-check-'));
  try {
    const baseFiles = {
      'README.md': '# Fixture\n\nSee [alpha](skills/core/alpha/SKILL.md#overview).\n',
      '.claude-plugin/marketplace.json': JSON.stringify(
        {
          name: 'fixture-wolfkit',
          plugins: [
            {
              name: 'wolfkit',
              source: './skills/core',
              skills: ['./alpha', './beta'],
            },
          ],
        },
        null,
        2,
      ),
      'skills/core/alpha/SKILL.md': [
        '---',
        'name: alpha',
        'description: Manual-only fixture skill.',
        'disable-model-invocation: true',
        '---',
        '',
        '# Alpha',
        '',
        '## Overview',
        '',
        'Details here.',
        '',
      ].join('\n'),
      'skills/core/alpha/agents/openai.yaml': [
        'policy:',
        '  allow_implicit_invocation: false',
        '',
      ].join('\n'),
      'skills/core/beta/SKILL.md': [
        '---',
        'name: beta',
        'description: Model-invocable fixture skill.',
        '---',
        '',
        '# Beta',
        '',
        'Details here.',
        '',
      ].join('\n'),
      'skills/archive/README.md': '# Archive\n\nSee [old](old/SKILL.md).\n',
      'skills/archive/old/SKILL.md': [
        '---',
        'name: old',
        'description: Parked skill — em dash here is ignored because archived.',
        'metadata:',
        '  internal: true',
        '---',
        '',
        'Archived content.',
        '',
      ].join('\n'),
    };

    writeFiles(tmpDir, baseFiles);

    for (const [relPath, content] of Object.entries(overrides)) {
      const absPath = path.join(tmpDir, relPath);
      if (content === null) {
        fs.rmSync(absPath, { recursive: true, force: true });
      } else {
        fs.mkdirSync(path.dirname(absPath), { recursive: true });
        fs.writeFileSync(absPath, content, 'utf8');
      }
    }

    return fn(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

describe('real wolfkit repository', () => {
  it('passes all validator checks cleanly', () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, '.claude-plugin', 'marketplace.json'), 'utf8'),
    );
    const expectedActiveSkills = manifest.plugins.reduce(
      (sum, plugin) => sum + plugin.skills.length,
      0,
    );
    const result = checkRepo(REPO_ROOT);
    assert.deepEqual(result.errors, []);
    assert.equal(result.ok, true);
    assert.equal(result.stats.activeSkills, expectedActiveSkills);
    assert.ok(result.stats.activeSkills > 0);
    assert.ok(result.stats.maintainedDocs > 0);
  });
});

describe('frontmatter validation', () => {
  it('passes on baseline fixture', () => {
    withFixture({}, (dir) => {
      const result = checkRepo(dir);
      assert.deepEqual(result.errors, []);
      assert.equal(result.ok, true);
    });
  });

  it('rejects duplicate YAML keys in frontmatter', () => {
    withFixture(
      {
        'skills/core/beta/SKILL.md': [
          '---',
          'name: beta',
          'name: beta',
          'description: Duplicate key.',
          '---',
          '',
          'Body.',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(
          result.errors.some((e) => e.includes('skills/core/beta/SKILL.md') && e.includes('YAML')),
          `unexpected errors: ${result.errors.join('\n')}`,
        );
      },
    );
  });

  it('rejects invalid YAML syntax and missing required fields', () => {
    withFixture(
      {
        'skills/core/beta/SKILL.md': [
          '---',
          'name: beta',
          'description: [unclosed',
          '---',
          '',
          'Body.',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('invalid YAML')));
      },
    );

    withFixture(
      {
        'skills/core/beta/SKILL.md': [
          '---',
          'name: beta',
          'description: "   "',
          '---',
          '',
          'Body.',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes("frontmatter 'description'")));
      },
    );
  });

  it('rejects folder/name mismatch and globally duplicate skill names across collections', () => {
    withFixture(
      {
        'skills/core/beta/SKILL.md': [
          '---',
          'name: wrong-name',
          'description: Mismatched name.',
          '---',
          '',
          'Body.',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('must match directory name')));
      },
    );

    withFixture(
      {
        'skills/incubating/beta/SKILL.md': [
          '---',
          'name: beta',
          'description: Duplicate across collections.',
          '---',
          '',
          'Body.',
        ].join('\n'),
        '.claude-plugin/marketplace.json': JSON.stringify(
          {
            name: 'fixture-wolfkit',
            plugins: [
              { name: 'wolfkit', source: './skills/core', skills: ['./alpha', './beta'] },
              { name: 'incubating', source: './skills/incubating', skills: ['./beta'] },
            ],
          },
          null,
          2,
        ),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes("duplicate skill name 'beta'")));
      },
    );
  });
});

describe('marketplace sync and parent SKILL.md ban', () => {
  it('rejects unregistered active skills on disk', () => {
    withFixture(
      {
        'skills/core/gamma/SKILL.md': [
          '---',
          'name: gamma',
          'description: Not listed in marketplace.json.',
          '---',
          '',
          'Body.',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(
          result.errors.some((e) =>
            e.includes('skills/core/gamma: active skill on disk is not registered'),
          ),
        );
      },
    );
  });

  it('rejects missing skill listed in marketplace.json', () => {
    withFixture(
      {
        '.claude-plugin/marketplace.json': JSON.stringify(
          {
            name: 'fixture-wolfkit',
            plugins: [
              {
                name: 'wolfkit',
                source: './skills/core',
                skills: ['./alpha', './beta', './ghost'],
              },
            ],
          },
          null,
          2,
        ),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('./ghost')));
      },
    );
  });

  it('rejects registering skills/archive in marketplace.json', () => {
    withFixture(
      {
        '.claude-plugin/marketplace.json': JSON.stringify(
          {
            name: 'fixture-wolfkit',
            plugins: [
              { name: 'wolfkit', source: './skills/core', skills: ['./alpha', './beta'] },
              { name: 'archived', source: './skills/archive', skills: ['./old'] },
            ],
          },
          null,
          2,
        ),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('skills/archive')));
      },
    );
  });

  it('requires metadata.internal: true on archived skills so the skills CLI hides them', () => {
    withFixture(
      {
        'skills/archive/old/SKILL.md': [
          '---',
          'name: old',
          'description: Archived skill missing internal flag.',
          '---',
          '',
          'Archived content.',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(
          result.errors.some(
            (e) =>
              e.includes('skills/archive/old/SKILL.md') &&
              e.includes('metadata.internal: true'),
          ),
        );
      },
    );
  });

  it('forbids parent skills/<collection>/SKILL.md', () => {
    withFixture(
      {
        'skills/core/SKILL.md': '# Parent skill should be forbidden\n',
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(
          result.errors.some((e) => e.includes('skills/core/SKILL.md: parent SKILL.md is forbidden')),
        );
      },
    );
  });
});

describe('invocation policy parity', () => {
  it('fails when disable-model-invocation: true lacks agents/openai.yaml', () => {
    withFixture(
      {
        'skills/core/alpha/agents/openai.yaml': null,
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('agents/openai.yaml must exist')));
      },
    );
  });

  it('fails when agents/openai.yaml disables implicit invocation without SKILL.md flag', () => {
    withFixture(
      {
        'skills/core/beta/agents/openai.yaml': 'policy:\n  allow_implicit_invocation: false\n',
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes("SKILL.md must set 'disable-model-invocation: true'")));
      },
    );
  });

  it('allows clean agents/openai.yaml without allow_implicit_invocation: false on model-invocable skills', () => {
    withFixture(
      {
        'skills/core/beta/agents/openai.yaml': 'interface:\n  display_name: Beta\n',
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.deepEqual(result.errors, []);
        assert.equal(result.ok, true);
      },
    );

    withFixture(
      {
        'skills/core/beta/agents/openai.yaml': 'policy:\n  allow_implicit_invocation: true\n',
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.deepEqual(result.errors, []);
        assert.equal(result.ok, true);
      },
    );
  });

  it('rejects non-boolean policy values and duplicate keys in agents/openai.yaml', () => {
    withFixture(
      {
        'skills/core/alpha/agents/openai.yaml': 'policy:\n  allow_implicit_invocation: "false"\n',
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('must be a boolean')));
      },
    );
  });
});

describe('markdown links, inline backtick runs, and heading slug collisions', () => {
  it('matches exact-length inline backtick runs when masking code spans', () => {
    const sample = [
      'Double ticks ignore single ticks: ``see [fake](missing-1.md) with `tick` inside``.',
      'Double ticks ignore triple ticks: ``see [fake](missing-2.md) with ```three``` inside``.',
      'Real link between single spans: `a` [real](missing-3.md) `b`.',
      'Unclosed double ticks do not swallow links: ``unclosed [real](missing-4.md)',
    ].join('\n');

    const links = extractMarkdownLinks(sample).map((l) => l.target);
    assert.deepEqual(links, ['missing-3.md', 'missing-4.md']);
  });

  it('ignores broken links inside exact-length backticks and fenced blocks, catches real ones', () => {
    withFixture(
      {
        'README.md': [
          '# Fixture',
          '',
          'Safe double backtick span: ``[not a link](nope.md) with `tick` and ```ticks``` inside``.',
          '',
          '> ```md',
          '> [inside blockquote fence](also-nope.md)',
          '> ```',
          '',
          'Valid link: [alpha](skills/core/alpha/SKILL.md#overview).',
          '',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.deepEqual(result.errors, []);
        assert.equal(result.ok, true);
      },
    );

    withFixture(
      {
        'README.md': [
          '# Fixture',
          '',
          'Code then real broken link: ``ok`` [broken](does-not-exist.md).',
          '',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('README.md:3: broken relative link')));
      },
    );
  });

  it('reserves emitted heading IDs to avoid collisions like A / A-1 / A -> a / a-1 / a-2', () => {
    const doc = ['# A', '', '## A-1', '', '## A', ''].join('\n');
    assert.deepEqual(extractHeadingIds(doc), ['a', 'a-1', 'a-2']);

    const reversedOrder = ['# A', '', '## A', '', '## A-1', ''].join('\n');
    assert.deepEqual(extractHeadingIds(reversedOrder), ['a', 'a-1', 'a-1-1']);

    assert.equal(
      slugifyHeading('1. Using `check.mjs` & `allow_implicit_invocation`'),
      '1-using-checkmjs--allow_implicit_invocation',
    );
    assert.equal(slugifyHeading('`--model <name>`'), '--model-name');
    assert.equal(slugifyHeading('`__init__` hook'), '__init__-hook');
    assert.equal(slugifyHeading('[Using `foo`](bar.md)'), 'using-foo');
  });

  it('validates heading anchors against collision-reserved IDs', () => {
    withFixture(
      {
        'README.md': [
          '# A',
          '',
          '## A-1',
          '',
          '## A',
          '',
          'Valid anchors: [first](#a), [explicit](#a-1), [second A](#a-2).',
          '',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.deepEqual(result.errors, []);
        assert.equal(result.ok, true);
      },
    );

    withFixture(
      {
        'README.md': [
          '# A',
          '',
          '## A-1',
          '',
          '## A',
          '',
          'Broken anchor: [missing](#a-3).',
          '',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes("broken anchor link '#a-3'")));
      },
    );
  });

  it('handles fenced code blocks on list-marker lines and inside nested lists', () => {
    withFixture(
      {
        'README.md': [
          '# List fences',
          '',
          '- ```sh',
          '  echo "em dash — inside list-marker fence"',
          '  ```',
          '',
          'Prose after list-marker fence — must be caught with [broken](nope.md).',
          '',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('README.md:7: em dash')));
        assert.ok(result.errors.some((e) => e.includes('README.md:7: broken relative link')));
      },
    );

    withFixture(
      {
        'README.md': [
          '# Nested list fences',
          '',
          '- outer item',
          '  - inner item',
          '    ```sh',
          '    echo "em dash — inside nested list fence"',
          '    ```',
          '',
        ].join('\n'),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.deepEqual(result.errors, []);
        assert.equal(result.ok, true);
      },
    );
  });

  it('preserves line numbers when masking multi-line inline code spans', () => {
    const masked = maskInlineCodeSpans('line1\n``span\nacross\nlines``\nline5');
    assert.equal(masked.split('\n').length, 5);
    assert.equal(masked.split('\n')[4], 'line5');
  });
});

describe('em dash checks', () => {
  it('allows em dashes inside fenced code blocks and rejects them outside', () => {
    const text = [
      'Clean line.',
      '```txt',
      'Fenced em dash — allowed.',
      '```',
      '> ~~~md',
      '> Blockquote fenced em dash — allowed.',
      '> ~~~',
      'Prose em dash — forbidden.',
    ].join('\n');
    assert.deepEqual(findEmDashes(text), [8]);

    withFixture(
      {
        'README.md': '# Clean\n\n```sh\n# em dash — inside code fence\n```\n',
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.deepEqual(result.errors, []);
      },
    );

    withFixture(
      {
        'README.md': '# Clean\n\nForbidden prose em dash — caught.\n',
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('README.md:3: em dash')));
      },
    );

    withFixture(
      {
        'skills/archive/README.md': '# Archive\n\nParked — not allowed in archive README.\n',
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(result.errors.some((e) => e.includes('skills/archive/README.md:3: em dash')));
      },
    );
  });

  it('rejects symlinked archive registrations and rogue marketplace entries outside active collections', () => {
    withFixture(
      {
        'extras/rogue/SKILL.md': 'Plain text without frontmatter.\n',
        '.claude-plugin/marketplace.json': JSON.stringify(
          {
            name: 'fixture-wolfkit',
            plugins: [
              { name: 'wolfkit', source: './skills/core', skills: ['./alpha', './beta'] },
              { name: 'extras', source: './extras', skills: ['./rogue'] },
            ],
          },
          null,
          2,
        ),
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(
          result.errors.some((e) =>
            e.includes('extras/rogue: registered in .claude-plugin/marketplace.json'),
          ),
        );
      },
    );

    withFixture({}, (dir) => {
      fs.symlinkSync(
        '../archive/old',
        path.join(dir, 'skills', 'core', 'alias'),
      );
      const mpPath = path.join(dir, '.claude-plugin', 'marketplace.json');
      const mp = JSON.parse(fs.readFileSync(mpPath, 'utf8'));
      mp.plugins[0].skills.push('./alias');
      fs.writeFileSync(mpPath, JSON.stringify(mp, null, 2));

      const result = checkRepo(dir);
      assert.equal(result.ok, false);
      assert.ok(
        result.errors.some((e) => e.includes('resolves into skills/archive/')),
      );
    });
  });
});

describe('shared commit-message section parity', () => {
  const sharedSections = [
    '## Title',
    '',
    'Use imperative titles under 72 characters.',
    '',
    '## Body',
    '',
    'Explain why when not obvious.',
    '',
    '## Attribution',
    '',
    'End with `Model: <name>`.',
    '',
    '```text',
    '## Title',
    'Model: Example',
    '```',
  ].join('\n');

  const baseCommitSkill = [
    '---',
    'name: commit-message',
    'description: General commit messages.',
    '---',
    '',
    'General commit rules.',
    '',
    sharedSections,
    '',
    '## Output',
    '',
    'Use `git commit -m`.',
    '',
  ].join('\n');

  const jjCommitSkill = [
    '---',
    'name: jj-commit-message',
    'description: JJ commit messages.',
    '---',
    '',
    'JJ commit rules.',
    '',
    sharedSections,
    '',
    '## Output',
    '',
    'Use `jj commit -m`.',
    '',
  ].join('\n');

  const manifestWithBoth = JSON.stringify(
    {
      name: 'fixture-wolfkit',
      plugins: [
        {
          name: 'wolfkit',
          source: './skills/core',
          skills: ['./alpha', './beta', './commit-message', './jj-commit-message'],
        },
      ],
    },
    null,
    2,
  );

  it('passes when shared Title, Body, and Attribution sections match verbatim (including fenced headings)', () => {
    const parsed = extractH2Sections(baseCommitSkill);
    assert.deepEqual(parsed.duplicates, []);
    assert.ok(parsed.sections.get('Attribution').includes('## Title'));

    withFixture(
      {
        '.claude-plugin/marketplace.json': manifestWithBoth,
        'skills/core/commit-message/SKILL.md': baseCommitSkill,
        'skills/core/jj-commit-message/SKILL.md': jjCommitSkill,
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.deepEqual(result.errors, []);
        assert.equal(result.ok, true);
      },
    );
  });

  it('fails when any shared section diverges between commit-message and jj-commit-message', () => {
    const driftedJj = jjCommitSkill.replace('Model: Example', 'Co-Authored-By: Drift');
    withFixture(
      {
        '.claude-plugin/marketplace.json': manifestWithBoth,
        'skills/core/commit-message/SKILL.md': baseCommitSkill,
        'skills/core/jj-commit-message/SKILL.md': driftedJj,
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(
          result.errors.some((e) =>
            e.includes("shared section '## Attribution' differs from skills/core/commit-message/SKILL.md"),
          ),
          `unexpected errors: ${result.errors.join('\n')}`,
        );
      },
    );
  });

  it('fails when a required shared section is missing or duplicated', () => {
    const missingBody = jjCommitSkill.replace('## Body\n\nExplain why when not obvious.\n\n', '');
    withFixture(
      {
        '.claude-plugin/marketplace.json': manifestWithBoth,
        'skills/core/commit-message/SKILL.md': baseCommitSkill,
        'skills/core/jj-commit-message/SKILL.md': missingBody,
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(
          result.errors.some((e) => e.includes("missing required shared section '## Body'")),
          `unexpected errors: ${result.errors.join('\n')}`,
        );
      },
    );

    const dupTitle = `${baseCommitSkill}\n## Title\n\nDuplicate.\n`;
    withFixture(
      {
        '.claude-plugin/marketplace.json': manifestWithBoth,
        'skills/core/commit-message/SKILL.md': dupTitle,
        'skills/core/jj-commit-message/SKILL.md': jjCommitSkill,
      },
      (dir) => {
        const result = checkRepo(dir);
        assert.equal(result.ok, false);
        assert.ok(
          result.errors.some((e) => e.includes("duplicate shared section '## Title'")),
          `unexpected errors: ${result.errors.join('\n')}`,
        );
      },
    );
  });
});
