"""Runs every file in Sql/ in order with DuckDB and saves the answer of each one in Outputs/.

    pip install duckdb
    python Code/RunSql.py
"""
from pathlib import Path
import os
import duckdb

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
(ROOT / "Outputs").mkdir(exist_ok=True)

db = duckdb.connect()
db.execute("set threads = 2")
db.execute("set memory_limit = '1GB'")

for file in sorted((ROOT / "Sql").glob("*.sql")):
    # each file builds its tables first and ends with the select that answers the question
    statements = duckdb.extract_statements(file.read_text(encoding="utf-8"))
    for s in statements[:-1]:
        db.execute(s)
    answer = db.sql(statements[-1].query)
    if file.stem[:2] in ("00", "99"):
        print(file.name, "done", answer.fetchall())
        continue
    target = f"Outputs/{file.stem}.csv"
    answer.write_csv(target)
    print(f"{file.name:28s} {len(db.sql(f'select * from read_csv({target!r})').fetchall()):4d} rows  {target}")
