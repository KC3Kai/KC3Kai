# KCRDB improvement updater

Updates the improvement (Akashi Arsenal) data of the Strategy Room from [KCRDB](https://kcrdb.hitomaru.dev/docs).

Output files:

- `src/data/akashi.json`: weekday -> gear id -> helper ship ids
- `src/data/WhoCallsTheFleet_items.nedb`: `improvement` of items (costs, consumed items, upgrades)

## Requirements

- Python 3 (standard library only, no `pip install`)
- Network access to KCRDB (and to akashi-list.me, if you use `--akashi-list`)

## Run

Run the commands from the repository root.

```bash
# Read the report only. No change to src/data.
python3 misc/kcrdb-improvement/update.py --dry-run

# Update src/data.
python3 misc/kcrdb-improvement/update.py

# Download the KCRDB records again (by default, the cache in .cache/ is used).
python3 misc/kcrdb-improvement/update.py --refresh

# Also fill gaps from akashi-list.me (recommended).
python3 misc/kcrdb-improvement/update.py --akashi-list path/to/api_start2.json
```

`api_start2.json` is the game master data (the response of `/kcsapi/api_start2/getData`).
To get it, copy the response from the DevTools network tab while the game starts,
or use a public copy, for example <https://github.com/Tibowl/api_start2>.

## Check the result

1. Read the report that the script prints. It counts all the data that KCRDB does not have:
   gaps filled from other sources, and costs written as `-1` (shown as `?`).
2. Examine the changes: `git diff --stat src/data` and `git diff src/data/akashi.json`.
3. If the script says that the item count changed, update `expectedItemCount`
   in `src/library/modules/WhoCallsTheFleetDb.js`.
4. Open the Akashi Arsenal tab of the Strategy Room and examine some gears.

## Files

- `update.py`: the updater. Its docstring tells how gaps are filled.
- `akashilist/`: parser for akashi-list.me pages, used only with `--akashi-list`.
- `.cache/`: downloaded records and `built.json` (the last result). Not committed.
