const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const configDirectory = path.join(projectRoot, 'config');

function ensureConfigFile(fileName, templateName) {
  const targetPath = path.join(configDirectory, fileName);
  const templatePath = path.join(configDirectory, templateName);

  if (fs.existsSync(targetPath)) {
    console.log(`[SLC setup] ${path.relative(projectRoot, targetPath)} already exists; keeping it unchanged.`);
    return;
  }

  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template is missing: ${path.relative(projectRoot, templatePath)}`);
  }

  const templateContents = fs.readFileSync(templatePath, 'utf8');
  JSON.parse(templateContents);
  fs.mkdirSync(configDirectory, { recursive: true });

  try {
    fs.writeFileSync(targetPath, templateContents.endsWith('\n') ? templateContents : `${templateContents}\n`, {
      encoding: 'utf8',
      flag: 'wx'
    });
    console.log(`[SLC setup] Created ${path.relative(projectRoot, targetPath)} from ${path.relative(projectRoot, templatePath)}.`);
  } catch (error) {
    if (error.code === 'EEXIST') {
      console.log(`[SLC setup] ${path.relative(projectRoot, targetPath)} already exists; keeping it unchanged.`);
      return;
    }
    throw error;
  }
}

try {
  ensureConfigFile('bos.json', 'bos.example.json');
  ensureConfigFile('teams.json', 'teams.example.json');
} catch (error) {
  console.error(`[SLC setup] Could not initialize configuration: ${error.message}`);
  process.exitCode = 1;
}
