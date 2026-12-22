import { attachDocent } from '../destination-docents.mjs';
import { landmarks } from '../saucer-landmark-catalog.js';

const get = id => document.getElementById(id);
const filters = ['search', 'country', 'category', 'coverage'].map(get);
const [search, country, category, coverage] = filters;
const landmarkById = new Map(landmarks.map(landmark => [landmark.id, landmark]));
const format = new Intl.NumberFormat();
const pageSize = 20;
let catalog;
let matching;
let active;
let page = 0;
let inspectionModels = new Set();

function canInspect(site) {
  return site.models.some(model => inspectionModels.has(model.filename));
}

function element(tag, label) {
  const node = document.createElement(tag);
  node.textContent = label;
  return node;
}

function link(label, href) {
  const node = element('a', label);
  node.href = href;
  return node;
}

function searchable(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

let docent;
function showProperty(site) {
  docent?.stop();
  const detail = get('detail');
  detail.hidden = !site;
  detail.replaceChildren();
  if (!site) return;

  const location = site.location?.map(value => value.toFixed(5)).join(', ');
  const metadata = [site.countries.join(', '), site.category, site.year,
    site.criteria, site.inDanger ? 'In Danger' : null].filter(Boolean);
  detail.append(element('h3', site.name), element('p', metadata.join(' · ')));
  const host = element('div', '');
  const label = element('p', 'Your fictional guide');
  host.append(label);
  detail.append(host);
  docent = attachDocent(label);
  docent.select({site});
  if (canInspect(site)) {
    const actions = element('p', '');
    actions.append(link('Fly by and inspect in 3D', './nautilus/inspect/?site=' + encodeURIComponent(site.id)));
    detail.append(actions);
  }
  if (location) detail.append(element('p', 'UNESCO reference coordinates ' + location));
  if (site.componentCount > 1) {
    detail.append(element('p', format.format(site.componentCount) + ' inscribed components'));
    const represented = new Set(site.models.map(model => model.componentRef).filter(Boolean));
    if (represented.size) {
      detail.append(element('p', format.format(represented.size) + ' of ' +
        format.format(site.componentCount) + ' components represented in the model collection'));
    }
  }
  const official = element('p', '');
  official.append(link('UNESCO property ' + site.id, 'https://whc.unesco.org/en/list/' + site.id + '/'));
  detail.append(official);

  if (site.id === '1595') {
    const port = element('p', '');
    port.append(link('Fly through Port Royal in Reality View', '../saucer-world.html?camera=reality&dimension=reality&landmark=port-royal'));
    detail.append(port);
  }

  if (site.id === '441') {
    const qin = element('p', '');
    qin.append(link('Explore Qin mausoleum in Reality View', '../saucer-world.html?camera=reality&dimension=reality&landmark=qin-estate'));
    detail.append(qin);
  }

  const landmark = landmarkById.get(site.landmark);
  if (landmark?.model) {
    detail.append(element('h4', 'Atlas display mesh'), element('p', landmark.name + ' · ' + landmark.credit));
    const actions = element('p', '');
    actions.append(
      link('View in the simulator', '../saucer-world.html?landmark=' + landmark.id),
      ' · ', link('Open GLB', '../models/landmarks/' + landmark.model),
      ' · ', link('Model source', landmark.source)
    );
    detail.append(actions);
  }
  for (const model of site.models) {
    const formatName = model.splats ? 'SOG' : 'GLB';
    const detailCount = model.splats ? format.format(model.splats) + ' splats' :
      model.points ? format.format(model.points) + ' points' : format.format(model.triangles) + ' triangles';
    const size = (model.bytes / 1024 ** 2).toFixed(1);
    const modelMetadata = element('p',
      [model.coverage, model.componentRef, detailCount, model.surfaceMethod].filter(Boolean).join(' · '));
    if (model.credit) {
      modelMetadata.append(' · ', model.creditUrl ? link(model.credit, model.creditUrl) : model.credit);
    }
    if (model.license) modelMetadata.append(' · ', model.license);
    detail.append(element('h4', model.name), modelMetadata);
    if (model.textures?.length) {
      const textures = model.textures.map(({width, height, count}) =>
        format.format(count) + ' at ' + width + ' × ' + height + ' px');
      detail.append(element('p', 'Texture images · ' + textures.join(', ')));
    }
    if (model.notes) detail.append(element('p', model.notes));
    if (model.attributionNotice) detail.append(element('p', model.attributionNotice));
    if (model.relatedModel) {
      const related = element('p', '');
      related.append(link(model.relatedModel.name, model.relatedModel.url));
      detail.append(related);
    }
    const actions = element('p', '');
    let tileDetails;
    if (model.terrain) {
      const file = element('code', 'data/heritage/' + model.filename);
      const rasterTiles = model.terrain.rasterMosaic?.tiles;
      const rasterLabel = model.terrain.groundPoints ? 'Source lidar tiles' :
        model.terrain.gsiTiles ? 'Example elevation tile' :
        rasterTiles?.[0]?.archiveMember ? 'Source raster archive' :
        rasterTiles ? 'First source elevation tile' :
        model.terrain.mgdsAsciiGrid ? 'Source bathymetry files' :
        model.terrain.rasterArchiveMember ? 'Source raster archive' :
        /\.bag(?:[?#]|$)/i.test(model.terrain.raster) ? 'Source BAG' :
        model.terrain.multipart ? 'Source coverage' : 'Source GeoTIFF';
      actions.append(file, ' · ' + size + ' MiB · ', link(rasterLabel, model.terrain.raster),
        ' · ', link('Data collection', model.source));
      if (model.terrain.validDataRaster) {
        actions.append(' · ', link('Source validity mask', model.terrain.validDataRaster));
      }
      if (model.terrain.textureAsset) {
        actions.append(' · ', link('Source orthophoto', model.terrain.textureAsset.url));
      }
      const rasterUrls = new Set([model.terrain.raster]);
      for (const [index, source] of (rasterTiles ?? []).entries()) {
        if (rasterUrls.has(source.url)) continue;
        rasterUrls.add(source.url);
        actions.append(' · ', link((source.archiveMember ? 'Source raster archive ' :
          'Source elevation tile ') + (index + 1), source.url));
      }
    } else if (model.plateau) {
      actions.append(element('code', 'data/heritage/' + model.filename), ' · ' + size + ' MiB · ',
        link('Source B3DM tile', model.plateau.tileUrl), ' · ', link('PLATEAU tileset', model.source));
    } else if (model.geometry) {
      actions.append(element('code', 'data/heritage/' + model.filename), ' · ' + size + ' MiB · ',
        link(model.geometry.kind === 'blendArchive' ? 'Model source' : 'Survey source', model.source));
      if (['objArchive', 'blenderObjArchive'].includes(model.geometry.kind) && model.geometry.tiles.length === 1) {
        actions.append(' · ', link('Source OBJ archive', model.geometry.tiles[0].url));
      }
      if (model.geometry.kind === 'blenderObj') {
        tileDetails = document.createElement('details');
        tileDetails.append(element('summary', 'Source mesh and textures'));
        const list = document.createElement('ul');
        for (const asset of model.geometry.tiles) {
          const item = document.createElement('li');
          item.append(link(asset.sourceName, asset.url));
          list.append(item);
        }
        tileDetails.append(list);
      }
      if (model.geometry.kind === 'fbxArchive') {
        actions.append(' · ', link('Source FBX archive', model.geometry.tiles[0].url));
      }
      if (model.geometry.kind === 'colladaArchive') {
        actions.append(' · ', link('Source COLLADA archive', model.geometry.tiles[0].url));
      }
      if (['glbArchive', 'glbFromTarZip'].includes(model.geometry.kind)) {
        actions.append(' · ', link('Download original dataset archive', model.geometry.tiles[0].url));
      }
      if (model.geometry.kind === 'blendArchive') {
        actions.append(' · ', link('Source Blender archive', model.geometry.tiles[0].url));
      }
      if (model.geometry.kind === 'potree') {
        actions.append(' · ', link('Source point cloud metadata', model.geometry.tiles[0].url));
      }
      if (model.geometry.kind === 'surveyPointCloud') {
        actions.append(' · ', link('Source point cloud archive', model.geometry.tiles[0].url));
      }
      if (['photogrammetryGrid', 'surveyLidar'].includes(model.geometry.kind)) {
        const tiles = model.geometry.tiles;
        const tileLinks = tiles.map((source, index) =>
          link((source.archiveMember ? 'Source lidar archive ' : 'Source LAZ tile ') + (index + 1), source.url));
        if (tileLinks.length > 8) {
          tileDetails = document.createElement('details');
          tileDetails.append(element('summary', 'Source lidar tiles (' + format.format(tileLinks.length) + ')'));
          const list = document.createElement('ul');
          for (const tileLink of tileLinks) {
            const item = document.createElement('li');
            item.append(tileLink);
            list.append(item);
          }
          tileDetails.append(list);
        } else {
          for (const tileLink of tileLinks) actions.append(' · ', tileLink);
        }
      }
      if (['b3dmScene', 'lod2Tiles'].includes(model.geometry.kind)) {
        actions.append(' · ', link('Source tileset', model.geometry.tileset));
      }
      if (model.geometry.kind === 'cityGml') {
        for (const source of model.geometry.tiles) {
          actions.append(' · ', link(source.archiveMembers ? 'Source CityGML archive' : 'Source CityGML', source.url));
        }
        if (model.geometry.boundarySource) {
          actions.append(' · ', link('Property boundary', model.geometry.boundarySource));
        }
      }
      if (model.viewer) actions.append(' · ', link('Open original viewer', model.viewer));
    } else {
      if (model.viewer) actions.append(link('Open interactive 3D view', model.viewer), ' · ');
      actions.append(link('Download ' + formatName + ' (' + size + ' MiB)', model.download), ' · ',
        link('Model source', model.source));
    }
    if (model.licenseUrl) actions.append(' · ', link('Terms of use', model.licenseUrl));
    if (model.upstream) actions.append(' · ', link('Upstream survey and license', model.upstream));
    detail.append(actions);
    if (tileDetails) detail.append(tileDetails);
  }
  if (site.surveys.length) {
    detail.append(element('h4', 'Published 3D survey sources'));
    const list = element('ul', '');
    for (const survey of site.surveys) {
      const item = element('li', '');
      item.append(link(survey.name, 'https://doi.org/' + survey.doi));
      list.append(item);
    }
    detail.append(list);
  }
  if (!landmark?.model && !site.models.length && !site.surveys.length) {
    detail.append(element('p', 'No 3D asset or survey source has been cataloged for this property.'));
  }
}

function render(focusId) {
  const totalPages = Math.ceil(matching.length / pageSize);
  const visible = matching.slice(page * pageSize, (page + 1) * pageSize);
  const results = get('results');
  results.replaceChildren();
  get('page').textContent = totalPages ? (page + 1) + ' / ' + totalPages : '';
  get('previous').disabled = page === 0;
  get('next').disabled = page + 1 >= totalPages;
  get('status').textContent = format.format(matching.length) + ' of ' +
    format.format(catalog.length) + ' properties';
  if (!visible.includes(active)) active = visible[0];
  showProperty(active);

  for (const site of visible) {
    const item = element('li', '');
    const button = element('button', site.name);
    button.setAttribute('aria-current', String(site === active));
    const tags = [site.countries.join(', ')];
    if (site.landmark) tags.push('Atlas mesh');
    if (site.models.some(model => model.download)) tags.push('Downloadable 3D model');
    if (site.models.some(model => model.plateau)) tags.push('PLATEAU building mesh');
    if (site.models.some(model => model.geometry && model.triangles && !model.surface &&
        !['cityGml', 'blendArchive'].includes(model.geometry.kind))) {
      tags.push('Textured building mesh');
    }
    if (site.models.some(model => model.geometry?.kind === 'cityGml')) tags.push('CityGML building mesh');
    if (site.models.some(model => model.geometry?.kind === 'blendArchive')) tags.push('Architectural reconstruction');
    if (site.models.some(model => model.points)) tags.push('Point cloud');
    if (site.models.some(model => model.surface)) tags.push('Elevation surface mesh');
    else if (site.models.some(model => model.terrain)) tags.push('Terrain mesh');
    if (site.surveys.length) tags.push(site.surveys.length + (site.surveys.length === 1 ? ' survey' : ' surveys'));
    button.append(element('small', tags.join(' · ')));
    button.addEventListener('click', () => {
      active = site;
      history.replaceState(null, '', '#site-' + site.id);
      render(site.id);
    });
    item.append(button);
    results.append(item);
    if (site.id === focusId) button.focus();
  }
}

function applyFilters() {
  const query = searchable(search.value.trim());
  matching = catalog.filter(site => {
    if (country.value && !site.countries.includes(country.value)) return false;
    if (category.value && site.category !== category.value) return false;
    if (coverage.value === 'model' && !site.landmark) return false;
    if (coverage.value === 'download' && !site.models.some(model => model.download)) return false;
    if (coverage.value === 'inspect' && !canInspect(site)) return false;
    if (coverage.value === 'terrain' && !site.models.some(model => model.terrain || model.surface)) return false;
    if (coverage.value === 'building' &&
        !site.models.some(model => model.plateau || (model.geometry && model.triangles && !model.surface))) return false;
    if (coverage.value === 'points' && !site.models.some(model => model.points)) return false;
    if (coverage.value === 'survey' && !site.surveys.length) return false;
    if (coverage.value === 'gap' && (site.landmark || site.models.length || site.surveys.length)) return false;
    return !query || searchable([site.name, ...site.countries, site.region, site.id].join(' ')).includes(query);
  });
  page = 0;
  render();
}

function openLinkedProperty() {
  const linkedSite = catalog.find(site => location.hash === '#site-' + site.id);
  if (!linkedSite) return;
  let index = matching.indexOf(linkedSite);
  if (index < 0) {
    for (const filter of filters) filter.value = '';
    matching = catalog;
    index = matching.indexOf(linkedSite);
  }
  page = Math.floor(index / pageSize);
  active = linkedSite;
}

try {
  const response = await fetch('./catalog.json');
  if (!response.ok) throw new Error('Catalog request failed');
  catalog = await response.json();
  const countries = [...new Set(catalog.flatMap(site => site.countries))].sort((a, b) => a.localeCompare(b));
  for (const name of countries) country.add(new Option(name));
  for (const filter of filters) filter.addEventListener('input', applyFilters);
  get('previous').addEventListener('click', () => { page--; render(); });
  get('next').addEventListener('click', () => { page++; render(); });
  matching = catalog;
  openLinkedProperty();
  window.addEventListener('hashchange', () => {
    openLinkedProperty();
    render();
  });
  render();
  fetch('./nautilus/inspect/models.json').then(async response => {
    if (!response.ok) return;
    inspectionModels = new Set(Object.keys(await response.json()));
    if (inspectionModels.size) {
      coverage.add(new Option('Interactive flyby and inspection', 'inspect'));
      showProperty(active);
    }
  }).catch(error => console.warn('Could not load available inspection models', error));
} catch (error) {
  get('status').textContent = 'The World Heritage catalog could not be loaded. Reload the page to try again.';
  console.error(error);
}
