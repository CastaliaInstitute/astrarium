"""Read a short segment of native motion counters along with the actual Android layer timing."""
import argparse,os,pathlib,re,subprocess,sys
parser=argparse.ArgumentParser()
parser.add_argument('serial')
parser.add_argument('directory',type=pathlib.Path)
parser.add_argument('--seconds',default=60,type=int)
args=parser.parse_args()
adb=['adb','-P',os.environ.get('ANDROID_ADB_SERVER_PORT','5038'),'-s',args.serial,'shell']
def shell(cmd): return subprocess.check_output([*adb,cmd],text=True,timeout=12).strip()
app='institute.castalia.astrarium.unesco'
pid=shell('pidof '+app)
if not pid.isdigit():sys.exit('Open the UNESCO app before measuring')
args.directory.mkdir(parents=True,exist_ok=True)
def logs():return shell('logcat -d -v epoch --pid='+pid+' -s TourFrames:I NautilusGL:I')
before=logs().splitlines()
subprocess.run([sys.executable,str(pathlib.Path(__file__).with_name('measure-frames.py')),args.serial,str(args.directory/'frames.csv'),'--seconds',str(args.seconds),'--report-every','5'],check=True)
if shell('pidof '+app)!=pid:sys.exit('Tour restarted during capture')
lines=[l for l in logs().splitlines() if l not in before and 'changed=' in l]
(args.directory/'poses.log').write_text('\n'.join(lines)+'\n')
# The first interval began before recording started.
samples=[tuple(map(int,m.groups())) for l in lines[1:] if (m:=re.search(r'ms=(\d+) changed=(\d+) held=(\d+)',l))]
if not samples:sys.exit('No complete native flight motion intervals in capture')
ms,changed,held=map(sum,zip(*samples))
print(f'{changed*1000/ms:.2f} changed views/sec in {ms/1000:.1f}s of complete flight counters, {held} held views')
if ms < (args.seconds-12)*1000:sys.exit('Insufficient native motion coverage. Check for inspection or loading pauses.')
