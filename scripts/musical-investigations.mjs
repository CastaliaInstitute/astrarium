// Reference and alternatives differ in a single intended musical dimension.
const games={
 voice:['Whose voice?','Which one sounds like Nautilus?','Wooden bars','Sung vowel','Nautilus answers. Let the child wave back.','Pip sings the same notes. Compare how the sound begins.','Point to the ship or the singer.','Whale Tale · S1E04'],
 pace:['Find the pace','Which one moves at Bruno’s speed?','Slow','Quick','Bruno walks beside the sound.','Lula flutters ahead. Bring the two speeds together again.','Walk two fingers on a knee or step on the dance pad.','The Puppet Princess · S2E06'],
 strength:['The quiet call','Which call is as soft as this one?','Soft','Full','Lula folds her wings and listens.','Lula opens her wings. Make the next gesture smaller.','Conduct with a small or wide gesture. Accept either from a seated position.','Hello Cello · S2E09'],
 register:['The low perch','Which sound belongs on the lower perch?','Low','High','Lula settles on the lower hand.','Lula flies to the upper hand. Offer the lower sound again.','Lift or lower one hand, or choose between two keyboard regions.','Quincy and the Instrument Dinosaurs · S2E27'],
 phrase:['The way back','Which one is the call we heard before?','Opening phrase','Descending phrase','Nautilus answers from the landing place.','Mimo traces the other phrase with a hand. Listen to the first call again.','Tap either drum pad to audition a path, then point to choose.','The Legend of the Golden Pyramid · S1E07']
}
const map={light:'phrase',loop:'phrase',path:'pace',tunnel:'voice',stack:'register',peak:'register',mirror:'phrase',high:'register',clock:'pace',water:'strength',tree:'voice',rhythm:'pace',balance:'voice',surface:'voice'}
const scenes={
 483:['voice','Lula hears Nautilus calling beyond the steps. Mar asks her to find the ship by its wooden voice.','Mar moves the lamp once the ship answers. Watch Lula’s shadow cross the cloth.'],
 1689:['phrase','Nell traces an enclosure on the tabletop. At the last curve Pip needs the call that began the visit.','Return to the beginning of the curve together.'],
 1466:['pace','Bruno slows down at a bend in the river cloth. Teo wants to walk beside him.','Let two fingers round the bend beside Bruno.'],
 150:['voice','At the entrance Orin and Mimo hear two possible replies from outside the cave.','Turn toward the ship together. The calls are pretend, not cave acoustics.'],
 492:['register','Lula needs a low resting place on Lina’s tabletop steps.','Land on a foam step away from the actual buildings.'],
 438:['pace','Mei follows a winding ridge with Bruno. Which walking speed keeps them together?','Trace one bend together at that speed.'],
 86:['register','Nour offers Lula two perches beside a tabletop pyramid.','Move from the low perch up the slope together.'],
 600:['register','Luc and Lula begin at the wide base of their tower.','Raise your hand toward the narrow top.'],
 252:['phrase','Tara and Pip take turns mirroring a musical gesture.','Mirror the motion with the other hand.'],
 307:['register','Jo offers a resting place before Lula flies high.','Lift the resting hand like the torch.'],
 426:['pace','Bea and Bruno sweep their hands slowly like a clock.','Let the hand complete its turn.']
}
export function musical(p,key){
 const [kind,scene,release]=scenes[p.id]||[map[key],p.host+' introduces a listening turn before the tabletop activity.','Return to the place cue and try the physical investigation.']
 const [title,question,match,other,yes,no,motion,episode]=games[kind]
 return {kind,title,scene,question,match,other,yes,no,motion,episode,release}
}
