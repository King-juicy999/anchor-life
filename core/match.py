"""The one basketball court: who is on each side, who has the ball and the score."""
import time

SIZES = {'1v1': 1, '2v2': 2, '5v5': 5}
LENGTH = 300  # seconds in a match
current = None


def side(pid):
    return next((i for i, team in enumerate(current['teams']) if pid in team), None) if current else None


def join(pid, team, mode):
    """Join a side, opening a new match if the court is free. True when this starts the game."""
    global current
    current = current or ({'size': SIZES[mode], 'teams': [[], []], 'score': [0, 0], 'owner': None, 'live': False} if mode in SIZES else None)
    if not current or current['live'] or team not in (0, 1) or len(current['teams'][team]) >= current['size']:
        return False
    for members in current['teams']:
        if pid in members:
            members.remove(pid)
    current['teams'][team].append(pid)
    if all(len(members) == current['size'] for members in current['teams']):
        current.update(live=True, owner=current['teams'][0][0], ends=time.monotonic() + LENGTH)
    return current['live']


def leave(pid):
    global current
    if side(pid) is None:
        return False
    current['teams'][side(pid)].remove(pid)
    home, away = current['teams']
    if not (home or away) or (current['live'] and not (home and away)):
        current = None
    elif current['owner'] == pid:
        current['owner'] = (home + away)[0]
    return True


def take(pid):
    if current and current['live'] and side(pid) is not None:
        current['owner'] = pid
        return True
    return False


def score(pid, points):
    if current and current['live'] and current['owner'] == pid and points in (2, 3):
        current['score'][side(pid)] += points
        return True
    return False


def view():
    if not current:
        return None
    left = round(current['ends'] - time.monotonic()) if current['live'] else LENGTH
    return {**{k: v for k, v in current.items() if k != 'ends'}, 'left': left}
