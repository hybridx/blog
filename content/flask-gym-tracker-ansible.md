---
title: "A Flask gym tracker, deployed the boring way with Ansible"
date: "2026-12-15"
topic: Engineering
excerpt: "My gym's workout page grew a Flask + SQLite backend with an admin panel, and the whole thing - app, gunicorn, backups, permissions - is deployed by a single Ansible playbook. Small projects deserve boring deployments too."
---

The gym website started as static HTML. Then it needed an admin panel to edit
the workout program. Then body-metric logging. Somewhere along the way it
became a small Flask app - and the deployment story had to stay as simple as
the static site it replaced.

## The app

Flask + SQLite, on purpose. A gym website has one writer (me) and a handful
of readers; SQLite behind gunicorn is the right amount of database. The
admin panel edits the workout program as YAML, and a metrics page charts
weight and other tracked values over time.

The interesting requirement: **the deployment must be one command and
idempotent**, because I'm the only maintainer and I deploy at 6am before the
gym opens.

## The Ansible side

```
gym-website-ansible/
├── inventory.yml
├── playbooks/
└── app/            # Flask app, wsgi.py, gymapp/
```

One playbook handles the full lifecycle:

- install runtime packages via the distro (`dnf`), not pip, so the server
  matches what's tested
- lay down the app tree with correct ownership and `SElinux`/permissions
- run the admin bootstrap CLI to seed config on first deploy
- manage gunicorn as a systemd unit
- rotate backups of the SQLite file before every deploy

```yaml
- name: Backup database before deploy
  command: sqlite3 {{ app_db }} ".backup {{ backup_dir }}/gym-{{ ansible_date_time.iso8601 }}.db"
```

## Testing the deployment too

The repo runs 90 tests in CI - unit tests for the Flask app plus a smoke
playbook check. If Ansible syntax drifts or the app's routes regress, the
pipeline catches it before my 6am deploy does.

## The takeaway

"Boring" is a feature. No containers, no orchestrator, no database server -
just a process manager, a file-based database with backups, and a playbook
that any Linux box can run end to end. For a small project, the best
deployment is the one you can explain in a paragraph - and fix in one.
