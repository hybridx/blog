"""systemd ExecCondition. Only a successful manual release of main is eligible."""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from urllib.request import urlopen

api = 'https://api.github.com/repos/hybridx/blog/actions/workflows/475462597/runs'
query = '?branch=main&event=workflow_dispatch&status=success&per_page=1'
with urlopen(api + query, timeout=15) as response:
    runs = json.load(response)['workflow_runs']
if not runs:
    raise SystemExit(1)
run = runs[0]
sha = run['head_sha']
if not (
    run['workflow_id'] == 475462597
    and run['path'] == '.github/workflows/deploy.yml'
    and run['repository']['id'] == run['head_repository']['id'] == 1197742927
    and run['actor']['id'] == run['triggering_actor']['id'] == 12994292
    and run['event'] == 'workflow_dispatch'
    and run['head_branch'] == 'main'
    and run['conclusion'] == 'success'
    and re.fullmatch('[a-f0-9]{40}', sha)
):
    raise SystemExit('Unexpected release metadata')

state = Path(os.environ['STATE_DIRECTORY'])
current = state / 'current'
if current.is_symlink() and current.resolve().name.startswith('release-' + sha + '-'):
    raise SystemExit(1)
# A failed build must not consume another checkout on every timer tick.
attempt = state / 'last-attempt'
key = f"{run['id']}-{run['run_attempt']}"
if attempt.exists() and attempt.read_text() == key:
    raise SystemExit(1)
head = subprocess.check_output(
    ['git', 'ls-remote', 'https://github.com/hybridx/blog.git', 'refs/heads/main'],
    text=True, timeout=30,
).split()[0]
if head != sha:
    raise SystemExit(1)
if shutil.disk_usage(state).free < 1024**3:
    raise SystemExit('Less than 1 GiB free for a new release')
Path(os.environ['RUNTIME_DIRECTORY'], 'commit').write_text(sha)
attempt.write_text(key)
