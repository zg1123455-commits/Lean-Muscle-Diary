#!/usr/bin/env python3
"""把 src/main/resources/seed/ 里的资料库原始数据转成 Flyway 迁移里的 INSERT 语句（打印到标准输出）。
    python3 -I fitness-server/tools/catalog_seed.py exercise > 片段.sql
迁移文件一旦上线就不能再改（Flyway 校验和），之后的修改请在管理端做，或新增一个迁移。
动作配图放在官网 deploy/site/media/ex/<code>-0.jpg、-1.jpg。"""
import json, pathlib, sys

SEED = pathlib.Path(__file__).resolve().parent.parent / 'src/main/resources/seed'
SITE = 'https://bojiriji.cn'
# 雪花 ID 之外留出的一段固定 ID，避免和运行时生成的冲突
BASE_ID = {'exercise': 7100000000000000000, 'food': 7200000000000000000}


def q(s):
    return "'" + s.replace('\\', '\\\\').replace("'", "''") + "'"


def exercise_rows():
    for x in json.loads((SEED / 'exercises.json').read_text(encoding='utf-8')):
        data = {k: x[k] for k in ('aliases', 'primary', 'secondary', 'equip', 'level', 'big', 'steps', 'tips')}
        data['images'] = ['%s/media/ex/%s-%d.jpg' % (SITE, x['code'], i) for i in (0, 1)]
        yield x['code'], x['name'], x['part'], data


def food_rows():
    for x in json.loads((SEED / 'foods.json').read_text(encoding='utf-8')):
        yield x['code'], x['name'], x['category'], {k: x[k] for k in ('aliases', 'per100', 'units')}


def main(kind):
    rows = list({'exercise': exercise_rows, 'food': food_rows}[kind]())
    print('INSERT INTO catalog_item (id, kind, code, name, category, data, enabled, sort) VALUES')
    lines = [' (%d, %s, %s, %s, %s, %s, 1, %d)' % (BASE_ID[kind] + i + 1, q(kind), q(c), q(n), q(cat), q(json.dumps(d, ensure_ascii=False, separators=(',', ':'))), (i + 1) * 10)
             for i, (c, n, cat, d) in enumerate(rows)]
    print(',\n'.join(lines) + ';')


if __name__ == '__main__':
    if len(sys.argv) != 2 or sys.argv[1] not in ('exercise', 'food'):
        sys.exit(__doc__)
    main(sys.argv[1])
