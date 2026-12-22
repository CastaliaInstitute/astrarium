from pathlib import Path
changes = {int(n): text for n,text in (row.split(" ",1) for row in Path(__file__).with_name("children.txt").read_text().splitlines())}
