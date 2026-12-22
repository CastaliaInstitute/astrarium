"""Install public domain Met originals and generate Science viewer entries."""
from pathlib import Path
import json, sys, urllib.request, html
root=Path(sys.argv[1])
groups=[
(276,'Samarra · glaze and glass',[
(853306,'Green splashes on a pale ceramic fragment','At Samarra, this ninth-century sherd preserves green splashes across a pale glaze. Follow the darker pools of colour along the break.'),
(447637,'Fragment of glass with a curved cut','This ninth-century Samarra glass fragment is only 2.9 cm across. Look for the curved cut catching the light.')]),
(1502,'Nalanda · modelling in stucco',[
(38412,'Stucco head with a row of curls across the forehead','Nalanda, seventh to eighth century. Look for the spiral curls above the eyes. The sculptor shaped the face in stucco over a clay core. The exact findspot is unconfirmed.'),
(38414,'Bodhisattva head wearing a pointed headdress','Compare the pointed headdress and the long earlobes on this second Nalanda head. It measures 13.7 cm from top to bottom. The exact findspot is unconfirmed.')]),
(139,'Taxila · figures along a gable',[
(38792,'Five tiers of carved figures next to an ornamental border','Start at the bottom and count the rows of worshippers. This 57.2 cm stone border is attributed to Taxila, second to fourth century CE. Its original building is unknown.')]),
(415,'Monte Albán · ceramic vessels',[
(310602,'Ceramic jar with a face beneath the flared rim','Look at the raised eyelids and the small ridges below the mouth. This Monte Albán jar stands just 10.2 cm tall. Its findspot is unconfirmed.'),
(312629,'Dark ceramic bottle with a tall spout joined to its neck','Trace the bridge connecting the narrow spout to the wide neck. This Monte Albán bottle is more than three times the height of the face jar. Its findspot is unconfirmed.')]),
(414,'Teotihuacan · two sides of a mask',[
(315802,'Stone mask seen from the front','Follow the long brow across the face to the squared ears. This 15.2 cm stone mask is attributed to Teotihuacan, third to seventh century CE. Its findspot is unconfirmed.'),
('315802-1','Hollowed reverse of the same stone mask','Turn the mask over. Compare the hollow behind the face with the thick edges left along the sides.')]),
(366,'Chan Chan · Chimú goldwork',[
(312755,'Two circular gold ear ornaments with concentric bands','Zoom in on the repeated figures around the centres. Each gold disc is 8.9 cm across. These illustrate the metalwork of the Chimú, whose capital was Chan Chan. Their findspot is unconfirmed.')]),
(560,'Paquimé · painted pottery',[
(313363,'Painted ceramic jar with raised eyes and a projecting nose','The same face repeats four times around this Casas Grandes jar, dated about 1250–1450 CE. Compare the photographed face with the reconstruction. Its findspot is unconfirmed.'),
(312814,'Brown and red stepped patterns on a pale ceramic vessel','Follow the stepped line around this earlier Casas Grandes vessel. The museum dates it to the sixth century. Its findspot is unconfirmed.')])]
parts=[]
for site,title,items in groups:
    after=' data-after-model="study-paquime.glb"' if site==560 else ''
    parts.append(f'          <details class="science-specimens" data-specimen-site="{site}"{after} hidden>\n            <summary>{title}</summary>')
    for key,alt,note in items:
        i,_,n=str(key).partition('-')
        d=json.load(urllib.request.urlopen('https://collectionapi.metmuseum.org/public/collection/v1/objects/'+i))
        assert d['isPublicDomain']
        url=([d['primaryImage']]+d['additionalImages'])[int(n or 0)]
        file=f'specimens/met-{key}.jpg'
        if not (root/file).exists(): urllib.request.urlretrieve(url,root/file)
        assert (root/file).read_bytes()[:2]==b'\xff\xd8'
        parts.append(f'''            <figure>
              <a href="{file}" target="_blank" rel="noopener">
                <img src="{file}" loading="lazy" decoding="async" alt="{html.escape(alt)}">
              </a>
              <figcaption>{note}
                <a href="https://www.metmuseum.org/art/collection/search/{i}">The Met · {html.escape(d['accessionNumber'])} · Public domain</a>
              </figcaption>
            </figure>''')
    parts.append('          </details>')
p=root/'../../index.html'
s=p.read_text()
k='          <details class="science-specimens" data-specimen-site="87"'
assert s.count(k)==1
if 'specimens/met-853306.jpg' not in s:p.write_text(s.replace(k,'\n'.join(parts)+'\n'+k))
