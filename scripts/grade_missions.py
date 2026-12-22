"""Editorial assessment of the local mission book and selected transcript scenes."""
from pathlib import Path
from statistics import mean
import csv,json
root=Path(__file__).resolve().parents[1]
out=root/'artifacts/docents'
plans=json.loads((out/'Mission-plans.json').read_text())
hand={p['id']:p for p in plans if p['status']=='Hand planned'}
# Scores in order: story purpose, listening, embodied response, development, payoff.
episodes=[
('S1E04','195–218','55345','A familiar horn identifies the route twice. The competing instrument changes.', 'Use the same target at a second fork.'),
('S1E07','188–229','55455','A remembered theme selects a door. The group must act again at the final entrance.','Give one sound two jobs. Leave out threatening surprises for toddlers.'),
('S1E08','166–179','55335','The missing group has a recognizable sound. Three successive comparisons locate it.','For a first visit, compare two options and leave time to reconsider.'),
('S2E06','148–159, 206–220','54555','The puppets need movement help. The pace increases, then learned gestures return in the show.','Let Bruno visibly adopt the pace a child demonstrates.'),
('S2E09','119–133, 164, 182–189','54545','Conducting volume helps locate a parent. A later gesture calls for attention.','Make changing loudness reveal distance. Keep pitch steady.'),
('S2E26','159, 192–220','55455','A series of clues converges on a single ride. Movement retrieves a missing clue.','Reserve cumulative clues for older children.')]
stories={
'483':('44423','The ship and Pip sound different, but identifying the ship does not explain the shadow.','Show the ship answering from behind the cloth. Its light reveals Lula. Repeat the call at boarding.'),
'1466':('44434','The speed of Bruno’s feet matters at the bend. The cloth keeps the idea tangible.','Let a slower pulse bring Bruno alongside. At the next bend let the child lead.'),
'438':('44433','Matching Bruno’s pace fits the ridge. San Antonio uses almost the same problem.','Use silent rests at towers so the child can signal when the walk resumes.'),
'1689':('44333','Returning to the starting sound suits a traced curve. The reason Pip needs it is thin.','Have Pip lose sight of the start. Recognizing the first call reunites the partners there.'),
'150':('44323','The ship has an identifiable voice. Finding it and finding the toy are separate problems.','Let the toy carry the call. Reveal its position after each listening turn.'),
'492':('34423','The low perch suits the steps. The child can guess from height alone.','Hide the landing place behind a tabletop screen until the child hears the cue.'),
'426':('33423','A clock suggests pace, but the movement puzzle asks about arm direction.','Keep one beat steady while a second hand moves twice as often. Let the child choose which to follow.'),
'600':('33423','The low sound fits the base. The physical problem concerns width.','Use register to guide Lula between two heights on the same tower.'),
'86':('23322','The musical prompt concerns a low perch. The pyramid activity concerns joining slopes.','Let each sloping hand carry a sound. At the peak listen for matching pitch.'),
'307':('23322','Jo aims high, but the answer is low. The reason to rest first is missing.','Let the child hear two calls and guide Lula to the height of the raised hand.'),
'252':('23322','Identifying the opening phrase does not require musical mirroring.','Let Pip imitate a gesture. Ask whether the second sound matches the first, then swap leaders.')}
assert stories.keys()==hand.keys()
rows=[]
def add(group,title,ref,scores,why,next_step):
    marks=list(map(int,scores))
    assert len(marks)==5 and all(1<=x<=5 for x in marks)
    rows.append([group,title,ref,*marks,sum(marks)*4,why,next_step])
for tag,lines,marks,why,step in episodes:
    path=next((root/'artifacts/little-einsteins').glob(tag+' *.txt'))
    add('Reference',path.stem[6:],tag+' lines '+lines,marks,why,step)
for key,(marks,why,step) in stories.items():
    p=hand[key]
    add('Storyboard',p['site'],key+' / '+p['host'],marks,why,step)
add('Runtime','Lula and the Little Shadow • voice choice enabled','little-player.js and listening-turn.mjs','23422','A child can actually retry, but light and audio feedback carry the choice. Finding the ship has no distinct on-screen outcome.','Show who answered on each side. Keep the gentle timeout and allow watching.')
add('Template','Shared placeholder for 1,205 sites','musical-investigations.mjs','13312','An adult can lead a comparison. The same handoff resumes the tabletop investigation regardless of site.','Write a local reason to listen and a consequence before staging.')
headers=['Group','Mission','Evidence','Purpose','Listening','Participation','Development','Payoff','Total /100','Reason','Next move']
with (out/'Mission-grades.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f);w.writerow(headers);w.writerows(rows)
md=['# How well does music carry the adventure?','','Editorial scores for shared, pre-reading play. These are judgments about design, not measured learning outcomes. The six selected reference episodes are strong examples, not a representative series average. The episode evidence is local transcript line numbers. The storyboards are plans. The runtime assessment uses the local optional listening turn, not a live toddler trial.','','## Scoring','','Give 1 for absent, 3 for a usable but partial connection and 5 for an idea sustained through the scene. Intermediate scores reflect mixed evidence. Each dimension carries 20 points. Participation credits invitations to move or respond, even on television. Actual input detection is a separate advantage of Astrarium.','','- **Purpose** — Is someone trying to accomplish something a child can see?','- **Listening** — Does hearing the relevant difference help solve the problem?','- **Participation** — Is there a meaningful action or judgment a child can try?','- **Development** — Does the idea return with a manageable change?','- **Payoff** — Does the child see or hear why the response mattered?','']
for group in ['Reference','Storyboard','Runtime','Template']:
    rr=sorted([r for r in rows if r[0]==group],key=lambda r:-r[8])
    print(group,mean(r[8] for r in rr),[mean(r[k] for r in rr) for k in range(3,8)])
    md+=['## '+group+' · '+str(round(mean(r[8] for r in rr)))+'/100','']
    for row in rr:
        md+=['### '+row[1]+' · '+str(row[8])+'/100','',row[2]+' · '+' / '.join(map(str,row[3:8]))+' in rubric order.','',row[9]+' **Next move** — '+row[10],'']
(out/'Mission-grades.md').write_text('\n'.join(md))
