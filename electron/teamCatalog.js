const fs = require('fs');
const path = require('path');

const MAX_TEAMS = 16;
const MAX_LOGO_BYTES = 750 * 1024;
const APP_ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(APP_ROOT, 'config', 'teams.json');
const LEGACY_CONFIG_PATH = path.join(APP_ROOT, 'teams.json');

function resolveCatalogPath(configPath) {
  if (configPath) return configPath;
  if (fs.existsSync(CONFIG_PATH)) return CONFIG_PATH;
  // Keep a root-level legacy catalogue as a recovery copy after migrating it.
  if (fs.existsSync(LEGACY_CONFIG_PATH)) {
    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
    try {
      fs.copyFileSync(LEGACY_CONFIG_PATH, CONFIG_PATH, fs.constants.COPYFILE_EXCL);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    return CONFIG_PATH;
  }
  return CONFIG_PATH;
}

function fail(message) {
  throw new Error(`[TeamCatalog] ${message}`);
}

function loadTeamCatalog(configPath) {
  configPath = resolveCatalogPath(configPath);
  let source;
  try {
    source = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (error) {
    fail(`Could not read config/teams.json: ${error.message}`);
  }
  if (!source || !Array.isArray(source.teams) || source.teams.length < 2 || source.teams.length > MAX_TEAMS) {
    fail(`config/teams.json must define between 2 and ${MAX_TEAMS} teams.`);
  }

  const ids = new Set();
  const names = new Set();
  const teams = source.teams.map((team, index) => {
    if (!team || typeof team !== 'object' || Array.isArray(team)) fail(`Team ${index + 1} must be an object.`);
    const id = typeof team.id === 'string' ? team.id.trim() : '';
    const name = typeof team.name === 'string' ? team.name.trim() : '';
    const shortName = typeof team.shortName === 'string' ? team.shortName.trim() : '';
    const active = team.active === undefined ? true : team.active;
    if (typeof active !== 'boolean') fail(`Team ${name || index + 1} active must be true or false.`);
    if (!/^[a-z0-9_-]{1,40}$/i.test(id) || ids.has(id)) fail(`Team ${index + 1} has an invalid or duplicate id.`);
    if (!name || Array.from(name).length > 60 || names.has(name.toLocaleLowerCase())) {
      fail(`Team ${index + 1} has an empty, duplicate, or overlong name.`);
    }
    if (Array.from(shortName).length > 12) fail(`Team ${name} shortName must be 12 characters or fewer.`);
    if (!/^#[0-9a-f]{6}$/i.test(team.color || '') || !/^#[0-9a-f]{6}$/i.test(team.secondaryColor || '')) {
      fail(`Team ${name} must have valid color and secondaryColor values.`);
    }
    if (typeof team.logo !== 'string' || !team.logo.trim()) fail(`Team ${name} must define a logo path.`);

    let logoPath = path.resolve(APP_ROOT, team.logo);
    // Older catalogues referenced the former graphics asset locations. Keep
    // them working after the bundled logos move into config/logos/.
    if (!fs.existsSync(logoPath)) {
      const relocatedLogo = path.join(APP_ROOT, 'config', 'logos', path.basename(team.logo));
      if (fs.existsSync(relocatedLogo)) logoPath = relocatedLogo;
    }
    if (!logoPath.startsWith(`${APP_ROOT}${path.sep}`)) fail(`Team ${name} logo must be inside the application folder.`);
    const extension = path.extname(logoPath).toLowerCase();
    const mimeType = extension === '.png' ? 'image/png'
      : extension === '.jpg' || extension === '.jpeg' ? 'image/jpeg'
        : extension === '.svg' ? 'image/svg+xml' : null;
    if (!mimeType) fail(`Team ${name} logo must be PNG, JPEG, or SVG.`);
    let image;
    try {
      image = fs.readFileSync(logoPath);
    } catch (error) {
      fail(`Could not read ${team.logo}: ${error.message}`);
    }
    if (!image.length || image.length > MAX_LOGO_BYTES) fail(`Team ${name} logo must be smaller than 750 KB.`);

    ids.add(id);
    names.add(name.toLocaleLowerCase());
    return {
      id,
      name,
      shortName,
      active,
      primaryColor: team.color,
      secondaryColor: team.secondaryColor,
      logo: `data:${mimeType};base64,${image.toString('base64')}`
    };
  });
  const activeTeams = teams.filter(team => team.active);
  if (activeTeams.length < 2) fail('config/teams.json must have at least 2 active teams.');
  return activeTeams;
}

module.exports = loadTeamCatalog;
