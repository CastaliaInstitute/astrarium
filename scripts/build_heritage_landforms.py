"""Crop public Copernicus GLO-30 rasters without resampling. Pass inspect directory."""

import json, sys, tempfile, urllib.request
from pathlib import Path
import rasterio
from rasterio.windows import Window

out = Path(sys.argv[1]) / "surfaces"
summits = {1719: (2917.7, 354099249), 454: (2033.0, 26862510), 547: (1864.8, 2239653006), 1292: (1819.9, 3671114805), 1201: (2964.0, 560080730), 1356: (2256.0, 4056839403), 768: (4509.0, 283190622), 111: (4377.0, 3784262551), 1230: (1139.0, 12593628494), 779: (3099.0, 11640578125)}
summits.update({
    120:(8848.86,164979149),335:(7816,299492171),1012:(4095.2,777468533),
    1213:(6250,3227322901),1403:(1620,332020283),225:(2914,274078063),
    100:(2523,26862595),419:(806,4207809160),
})
# Fossil and excavation context. Coordinates identify a visitor landmark
# or a representative locality, not an individual specimen's recovery point.
landscapes = {
    915:(-26.0156575,27.7345613,'Sterkfontein · cave complex',390,1.7,.86,'Look for the exposed rock and scrub around the entrance. The shinbones shown in Science come from Sterkfontein. The terrain records the surface above the fossil-bearing caves. Location © OpenStreetMap contributors, ODbL · node 25808697.'),
    1723:(-29.5222932,31.0859640,'Sibhudu Cave · rock shelter',345,-.55,.7,'Follow the river bend below the wooded slope. The excavation photograph shows the layers of occupation beneath the shelter. Location © OpenStreetMap contributors, ODbL · node 14296633555.'),
    966:(-30.0753895,-67.9152921,'Ischigualasto · El Hongo',540,-1.04,.68,'Look for bands of contrasting sediment in the desert around El Hongo. The Panphagia skeleton illustrates the wider fossil record of Ischigualasto. Landmark © OpenStreetMap contributors, ODbL · node 3228709623.'),
    593:(-7.4556944,110.8343889,'Sangiran · museum landscape',485,.28,.85,'Find the museum buildings among the cultivated hills of Sangiran. The skull replica in Science represents the surrounding fossil beds. The flight centres on the museum listed in Katalog Museum Indonesia, volume 1.'),
    1388:(24.6591919,102.9664665,'Chengjiang · Maotianshan',425,1.3,.8,'Trace the wooded ridge around the Chengjiang fauna exhibition site. The trilobite photograph shows a fossil preserved in the fine sediment of an ancient sea. Location © OpenStreetMap contributors, ODbL · way 964974703.'),
    1014:(3.8141112,113.7826843,'Niah · Great Cave',570,-1.12,.61,'Follow the break in the forest at the limestone escarpment. The skull in Science is associated with the Great Cave. The canopy and rock roof obscure the interior in this surface survey. Location © OpenStreetMap contributors, ODbL · node 6948416085.'),
    10:(11.1666667,40.5833333,'Lower Awash · Hadar region',2100,-1.5,.67,'Follow the branching channels cutting through the sediments of the Hadar region. Lucy comes from this landscape. The flight shows the regional setting rather than the precise discovery point.'),
    13:(8.7047518,38.6016333,'Melka Kunture · excavation area',490,.18,.82,'Trace the riverbank beside the archaeological site and look for the excavation shelters. Compare the terrain with the worked stone shown in Science. Location © OpenStreetMap contributors, ODbL · node 2041931523.'),
    801:(3.95254,36.21408,'Sibiloi · Koobi Fora',1650,-.98,.67,'Look for the dry channels and pale outcrops on the eastern side of Lake Turkana. The skull cast in Science represents the Koobi Fora fossil record. Regional reference © GeoNames, CC BY 4.0 · 190537.'),
    17:(5.4025,35.9301667,'Lower Omo · Kibish Formation',1550,1.18,.62,'Look for gullies exposing layers of sediment in the Kibish Formation. This pass uses the published Omo I locality as a landscape reference. The Omo II skull shown in Science was recovered at a different locality.'),
    39:(-2.9950167,35.3524833,'Ngorongoro · Olduvai Gorge',1150,-.34,.57,'Follow the branching gorge across the plain. Erosion has cut through successive sediment layers, exposing the fossil-bearing beds. The skull cast in Science comes from Olduvai. Location © OpenStreetMap contributors, ODbL · node 4714983531.'),
    449:(39.688508,115.9254442,'Zhoukoudian · Locality 1',310,.76,.74,'Look for the protective structure on the hillside at the Peking Man excavation. The illustration in Science records the shape of Skull X. Location © OpenStreetMap contributors, ODbL · node 9927050250.'),
    1393:(32.6705515,34.966297,'Mount Carmel · Nahal Me’arot',485,-1.28,.64,'Look for the line of caves where the cliff meets the coastal plain. The view centres on HaNahal Cave. The skull cast in Science is from neighbouring Skhul Cave. Location © OpenStreetMap contributors, ODbL · node 905117545.'),
    1405:(37.667694,32.8283446,'Çatalhöyük · North Shelter',295,1.15,.83,'This cutaway removes the modern shelter. Follow the shared mudbrick walls from Building 1 to Building 77 and the smaller rooms beside Building 3. Layout after Camilla Mazzucato’s 2013 excavation plan. Wall heights, textures and placement are approximate. Shelter footprint © OpenStreetMap contributors, ODbL · way 321336137.'),

    1186:(29.26841,30.02321,'Whale Valley · fossil trail',280,0,.84,'Compare the long vertebrae of Basilosaurus with the shorter spine of Dorudon. Both skeletons are illustrative reconstructions at approximate life scale beside the visitor path. Their positions and bone arrangements are estimated. The separate skull model shows the actual WH074 specimen. Trail © OpenStreetMap contributors, ODbL · way 79473834.'),
    120:(27.9880614,86.9252100,'Sagarmatha · Mount Everest',2120,-.41,.29,'Follow the ridge from the South Summit to the main summit. Look down the southwest face toward the ice of the Western Cwm.'),
    335:(30.3760768,79.9701154,'Nanda Devi · main summit',1780,2.1,.49,'Look across the sharp crest into the glacial basin encircled by the mountains of the Nanda Devi Sanctuary.'),
    1012:(6.0750667,116.5587,'Kinabalu · Low’s Peak',1410,1.37,.46,'Trace the edge of the granite summit plateau. Compare its smooth upper slopes with the abrupt drop into Low’s Gully.'),
    1213:(31.1063572,102.9019889,'Mount Siguniang · Yaomei Feng',1840,-.82,.36,'Trace the narrow crest south from the tallest of the four sister peaks. Snow fills the hollows below the ridge.'),
    1559:(27.9193854,108.6921395,'Fanjingshan · summit ridge',960,.81,.52,'Look for the spine of exposed rock above the forest and follow the ridge south toward the second pinnacle. Location © OpenStreetMap contributors, ODbL · node 699700351.'),
    1403:(6.7400219,126.1818812,'Mount Hamiguitan · summit',1250,-.9,.56,'Follow the forested ridge. Compare the texture of the canopy on the exposed crest with the sheltered ravines below.'),
    225:(41.7673317,23.3988444,'Pirin · Vihren',1470,1.66,.39,'Trace the pale marble ridge past the summit and compare the steep headwalls with the bowl-shaped glacial hollows.'),
    100:(43.1281152,19.0346551,'Durmitor · Bobotov Kuk',1510,-.58,.46,'Look for steep ribs of limestone and the hollows between the ridges. The neighbouring summit to the northwest is Bezimeni vrh.'),
    765:(56.0564183,160.6422989,'Kamchatka · Klyuchevskaya Sopka',2320,1.03,.66,'Look into the crater and follow the channels radiating down the volcanic cone. Eruptions change the rim, so this view retains the elevation survey surface. Location © OpenStreetMap contributors, ODbL · node 244373306.'),
    701:(5.968829,-62.5361495,'Canaima · Angel Falls',1240,1.63,.34,'Follow the stream to the brink of the table mountain and look down the cliff into the forest. The imagery records the landscape at one moment, including seasonal changes in flow. Location © OpenStreetMap contributors, ODbL · node 366604035.'),
    814:(15.3184146,-61.2944251,'Dominica · Boiling Lake',370,-.35,.92,'Look for the pale pool in the volcanic basin. Steam rises where water is heated beneath the surface. Lake outline © OpenStreetMap contributors, ODbL · way 222116259.'),
    419:(49.5940076,-57.7838788,'Newfoundland · Gros Morne Mountain',2100,-2.1,.48,'Compare the broad flat mountaintop with the steep-sided valleys carved into the plateau by ice.'),
 1076:(40.1125611,49.3818972,'Gobustan · Boyukdash mountain',850,1.36,.61,'Follow the edge of the rocky terrace above the plain. The park spans several separate hills. This pass visits Boyukdash, UNESCO component 1076rev-002.'),
 1382:(49.3339667,88.3953833,'Tsagaan Salaa–Baga Oigor',1180,.46,.66,'Follow the valley between the mountain slopes. The UNESCO component reference locates this part of the valley. Individual engraved boulders are too small to resolve in the terrain grid.'),
 1743:(53.0437475,57.0651917,'Shulgan-Tash · cave entrance',325,-.32,.63,'Follow the slope down to the cave entrance. This surface survey shows the setting of the painted chambers, which lie underground. Entrance © OpenStreetMap contributors, ODbL · node 803980098.'),
 1740:(35.6038758,129.1778042,'Bangucheon · Bangudae Terrace',300,-2.15,.56,'Trace the bend of the water beside the terrace. The engraved rock face sits at the water’s edge. Location © OpenStreetMap contributors, ODbL · node 5923867887.'),
 1145:(43.8039266,75.5342344,'Tanbaly · Group IV',320,1.04,.7,'Look for the dark outcrops along the ravine. The engravings are distributed among several groups. This pass focuses on Group IV. Location © OpenStreetMap contributors, ODbL · node 5587648323.'),
 94:(46.023408,10.348408,'Valcamonica · Foppe di Nadro',370,-1.72,.8,'Follow the forested slopes above the valley floor. The incised panels lie among the trees. The flight centres on the area photographed by Luca Giarelli at Foppe di Nadro.'),
 912:(29.7546981,105.7934982,'Dazu · Baodingshan',345,-.25,.83,'Follow the curved cliff beside the temple buildings. The reliefs are carved into its face, below the tree canopy. Location © OpenStreetMap contributors, ODbL · way 739463157.'),
 1508:(22.2586678,107.0120701,'Huashan · river cliff',480,-1.85,.49,'Look for the steep bank where the river cuts past the mountain. The paintings occupy a cliff face above the water. Location © OpenStreetMap contributors, ODbL · node 13602023364.'),
 1472:(28.0099492,40.9122395,'Jubbah · Jabal Umm Sinman',1250,1.65,.52,'Trace the edge of the sandstone outcrop where it meets the sand. The engraved panels are distributed around the mountain. Location © OpenStreetMap contributors, ODbL · node 8069353886.'),
    1719: (40.086239, 22.358553, 'Olympus · Mytikas', 1950, 1.3, 0.48, 'Compare the broken crest of Mytikas with the adjacent towers and the steep gullies below.'),
    454: (40.1584206, 24.3272583, 'Mount Athos · summit', 2600, 1.15, 0.54, 'Follow the branching spurs from the exposed summit down the wooded slopes of the peninsula.'),
    547: (30.1271128, 118.1652327, 'Huangshan · Lotus Peak', 1480, 0.63, 0.53, 'Trace the narrow ridges that connect the granite summits above the forest.'),
    1292: (28.9092616, 118.0590519, 'Sanqingshan · Yujing Peak', 1580, 0.92, 0.54, 'Look for the steep granite ridges separated by deeply shaded ravines.'),
    1201: (-15.94666, 35.60568, 'Mulanje · Nakodzwe Peak', 1900, 0.6, 0.55, 'Compare the rocky summit with the gentler surface of the high plateau below.'),
    1356: (18.0470562, -76.5789266, 'Blue Mountain Peak · Jamaica', 2020, -0.7, 0.43, 'Follow the forested crest and the smaller ridges branching from it.'),
    768: (49.8070677, 86.5899075, 'Altai · Belukha', 3100, 0.29, 0.58, 'Look for the saddle between the snow-covered summits and the ice draining into the valleys below.'),
    111: (6.826419, 39.8190149, 'Bale Mountains · Tullu Dimtu', 2600, -0.83, 0.47, 'Compare the rounded summit with the broad upland surface of the Sanetti Plateau.'),
    1230: (40.5301552, 72.7865829, 'Sulaiman-Too · Shor-Too', 1300, 0.24, 0.48, 'Follow the rocky spine rising above the streets of Osh and look for the gaps between its summits.'),
    779: (29.5103461, 103.3322029, 'Mount Emei · Wanfo Summit', 2150, 1.45, 0.57, 'Trace the abrupt edge of the summit ridge and compare the forested slopes on either side.'),

    1100: (
        -22.94944,
        -43.15556,
        "Sugarloaf Mountain · Rio de Janeiro",
        1300,
        1.25,
        0.43,
        "Follow the steep rock face of Sugarloaf down to the wooded slopes at the entrance to Guanabara Bay.",
    ),
    1000: (
        -3.8533,
        -32.4415,
        "Fernando de Noronha · northwestern cliffs",
        1450,
        -1.5,
        0.85,
        "Look down along the indented coast, where small offshore rocks rise from the shallow water.",
    ),
    1: (
        -0.286,
        -90.556,
        "Bartolomé Island · Galápagos",
        850,
        1.58,
        0.89,
        "Compare the narrow strip between two bays with the higher volcanic ground to the east.",
    ),
    820: (
        5.524444,
        -87.08,
        "Cocos Island · high ridge",
        2700,
        -1.2,
        0.5,
        "Trace the drainage channels from the high ridge through the forest toward the ocean.",
    ),
    1386: (
        7.16111,
        134.37611,
        "Jellyfish Lake · Palau",
        1060,
        2.45,
        1.04,
        "Look for the lake enclosed by forested ridges and the narrow channels just beyond them.",
    ),
    740: (
        -40.302222,
        -9.963333,
        "Edinburgh Peak · Gough Island",
        2800,
        -1.6,
        0.45,
        "Follow the steep ridges away from the summit toward the Atlantic.",
    ),
    629: (
        -54.4945,
        158.942,
        "Macquarie Island · northern isthmus",
        1500,
        2.4,
        0.71,
        "Look for the low neck of land joining the northern headland to the main island.",
    ),
    877: (
        -52.570833,
        169.165833,
        "Mount Honey · Campbell Island",
        2400,
        0.65,
        0.43,
        "Follow the rounded summit ridge down toward the deeply indented coastline.",
    ),
    577: (
        -53.103611,
        73.5175,
        "Big Ben · Heard Island",
        3300,
        1.15,
        0.69,
        "Look for the summit rising above the ice and the channels that radiate down the volcano.",
    ),
    487: (
        -24.3395,
        -128.332,
        "Henderson Island · northern shore",
        1640,
        3.02,
        0.61,
        "Compare the low coastal strip with the raised limestone plateau behind it.",
    ),
}
targets = {
    **{k: v[:5] for k, v in landscapes.items()},
    403: (-3.065, 37.36, "Kibo · summit crater", 3200, 0.3),
    800: (-0.152497, 37.308889, "Mount Kenya · Batian", 1850, 0.72),
    684: (0.385552, 29.872503, "Mount Stanley · Margherita Peak", 1950, 1.6),
    63: (-1.519162, 29.249996, "Nyiragongo · summit crater", 1850, -0.38),
    137: (-2.250049, 28.688639, "Mount Kahuzi", 1650, 0.65),
    155: (7.621944, -8.408338, "Mount Nimba · Richard-Molard", 1700, 1.45),
    1007: (-33.961722, 18.409278, "Table Mountain · northern escarpment", 2900, 3.14),
    9: (13.236108, 38.36833, "Ras Dashen", 2100, -1.1),
    447: (-25.345, 131.03611, "Uluṟu", 3900, -0.24),
    181: (-41.684722, 145.951667, "Cradle Mountain", 1520, 3.14),
    1094: (-17.485, 128.376, "Bungle Bungle Range · sandstone domes", 1300, 0.4),
    303: (-25.6954, -54.4373, "Devil’s Throat · Iguazú", 860, 2.3),
    355: (-25.688, -54.439, "Iguaçu · Brazilian overlook", 1050, 2.65),
    509: (-17.92453, 25.85539, "Victoria Falls · First Gorge", 1250, -0.2),
    1264: (33.458, 126.9423, "Seongsan Ilchulbong crater", 920, 1.2),
    1161: (13.810556, -61.065556, "Gros Piton", 1400, -1.55),
}
selected = set(map(int,sys.argv[2:]))
features = {}
if selected:
    existing = (out/'landforms.js').read_text()
    features = {int(k):v for k,v in json.loads(existing.split('=',1)[1].strip().rstrip(';')).items()}
for key, (lat, lon, basis, span, angle) in targets.items():
    if selected and key not in selected: continue
    tile = f"{'N' if lat >= 0 else 'S'}{abs(int(lat//1)):02}_00_{'E' if lon >= 0 else 'W'}{abs(int(lon//1)):03}"
    name = f"Copernicus_DSM_COG_10_{tile}_00_DEM"
    path = Path(tempfile.gettempdir()) / (tile + ".tif")
    if key==1076:
        # The eastern Azerbaijan tile is absent from the public GLO-30 bucket.
        import gzip
        path=Path(tempfile.gettempdir())/"N40E049.hgt"
        if not path.exists():
            with urllib.request.urlopen("https://s3.amazonaws.com/elevation-tiles-prod/skadi/N40/N40E049.hgt.gz") as stream:
                path.write_bytes(gzip.decompress(stream.read()))
    elif not path.exists():
        urllib.request.urlretrieve(
            f"https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif", path
        )
    with rasterio.open(path) as src:
        row, col = src.index(lon, lat)
        radius = 125 if key == 447 else 110
        side = radius * 2 + 1
        win = Window(col - radius, row - radius, side, side)
        neighbors={915:"S26_00_E027",39:"S04_00_E035",1186:"N29_00_E029",94:"N45_00_E010",1472:"N27_00_E040",1508:"N22_00_E106",
                   120:"N28_00_E086",335:"N30_00_E080"}
        if key in neighbors:
            # Keep native resolution across the one-degree tile edge.
            from rasterio.merge import merge
            adjacent = neighbors[key]
            neighbor=Path(tempfile.gettempdir())/(adjacent+".tif")
            if not neighbor.exists():
                stem=f"Copernicus_DSM_COG_10_{adjacent}_00_DEM"
                urllib.request.urlretrieve(f"https://copernicus-dem-30m.s3.amazonaws.com/{stem}/{stem}.tif",neighbor)
            with rasterio.open(neighbor) as other:
                assert other.res==src.res
                a=merge([src,other],bounds=src.window_bounds(win),masked=True,nodata=-9999)[0][0]
        else:
            a = src.read(1, window=win, masked=True)
        assert a.shape == (side, side) and not a.mask.any(), (key,a.shape,a.mask.sum(),a.min(),a.max())
        west, south = src.xy(row + radius, col - radius)
        file = f"landform-{key}.f32"
        a.data[::-1].astype("<f4").tofile(out / file)
        print(key, a.min(), a[radius, radius], a.max())
        features[key] = dict(
            lat=lat,
            lon=lon,
            basis=basis,
            span=span,
            viewAngle=angle,
            terrainScale=max(340, round(span / 4)),
            elevationGrid=dict(
                url="surfaces/" + file,
                width=side,
                height=side,
                west=west,
                south=south,
                lonStep=src.res[0],
                latStep=src.res[1],
            ),
        )
        if key in landscapes:
            features[key].update(
                closeElevation=landscapes[key][5], landscapeNote=landscapes[key][6]
            )
        if key==1405:
            features[key].update(blocks='1405',terrainScale=85,surveyGround=True,course=0)
        if key==1186:
            features[key].update(blocks='1186',terrainScale=80,surveyGround=True,course=0)
        if key==120:
            features[key]['approachElevation']=.49
        if key==765:
            features[key]["shadowLift"]=True
        if key in summits:
            height, node = summits[key]
            features[key].update(summitMetres=height, summitNode=node)
            features[key]["landscapeNote"] += f" The summit is interpolated to a mapped elevation of {height:,.0f} m within the 30 m terrain grid."
        if key in (63, 403):
            features[key]["closeElevation"] = 1.16
(out / "landforms.js").write_text(
    "export const landforms = "
    + json.dumps(features, indent=2, ensure_ascii=False)
    + ";\n"
)
