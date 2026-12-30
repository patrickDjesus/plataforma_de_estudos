#!/usr/bin/env python3
"""Gera e valida as 12 empresas do Expediente e grava data/empresas.json.

- As 3 antigas (padaria, loja, atlas) vêm de tools/gerar_dados.py.
- As novas ficam em tools/empresas/<id>.py, cada uma com build() -> (setup_sql, pedidos, meta).
Rodar:  python3 tools/gerar_empresas.py      (sai com erro se houver qualquer problema)
"""
import importlib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, 'empresas'))
from valida import validate, DATA  # noqa: E402
import gerar_dados  # noqa: E402

NOVAS = ['oficina', 'petshop', 'burger', 'academia', 'idiomas', 'moda', 'banco', 'hotel', 'stream']

TRAITS = {'cafeinado', 'piadista', 'perfeccionista', 'fofoqueiro', 'mentor', 'ansioso', 'festeiro', 'focado'}
LIKES = {'cafe', 'doce', 'salgado', 'cha', 'livro', 'planta'}
KINDS = {'frente', 'escritorio', 'dados', 'copa', 'reuniao', 'servidores', 'diretoria', 'deposito', 'cozinha', 'oficina'}
PORTE = {'pequena': dict(lv=(1, 2), minimo=14, per=5, pay=(80, 100), andares=(2, 3)),
         'media': dict(lv=(1, 3), minimo=18, per=6, pay=(150, 180), andares=(4, 5)),
         'grande': dict(lv=(2, 5), minimo=22, per=7, pay=(260, 300), andares=(7, 9))}

ANTIGAS = [
    dict(id='padaria', name='Padaria Pão de Ouro', size='pequena', ramo='Padaria de bairro',
         pitch='A padaria do bairro quer sair do caderninho. Você é a única pessoa que mexe com dados.',
         learn='SELECT, WHERE, ORDER BY, COUNT, SUM, GROUP BY', pay=90, per_day=5, base_lvl=1, max_lvl=3,
         today='2026-12-30', color='#f59e0b', color2='#b45309', boss='lucia', help='',
         people=[dict(id='lucia', name='Dona Lúcia', role='Dona da padaria', look='lucia', trait='perfeccionista', likes='cha', floor=1),
                 dict(id='jorge', name='Seu Jorge', role='Padeiro', look='jorge', trait='piadista', likes='salgado', floor=0),
                 dict(id='carla', name='Carla', role='Caixa', look='carla', trait='fofoqueiro', likes='doce', floor=0)],
         floors=[], player_floor=1),
    dict(id='loja', name='Ponto Azul', size='media', ramo='Loja online',
         pitch='Loja online que cresce todo mês. Vendas, financeiro e suporte vivem te pedindo números.',
         learn='JOIN, LEFT JOIN, GROUP BY, HAVING, datas, CASE, subconsulta', pay=160, per_day=6, base_lvl=1, max_lvl=3,
         today='2026-12-30', color='#3b82f6', color2='#1d4ed8', boss='bia', help='',
         people=[dict(id='bia', name='Bia', role='Gerente', look='bia', trait='perfeccionista', likes='cafe', floor=3),
                 dict(id='caio', name='Caio', role='Vendas', look='caio', trait='festeiro', likes='salgado', floor=1),
                 dict(id='duda', name='Duda', role='Financeiro', look='duda', trait='focado', likes='cha', floor=2),
                 dict(id='rafa', name='Rafa', role='Suporte', look='rafa', trait='ansioso', likes='doce', floor=1),
                 dict(id='leo', name='Léo', role='Dev júnior', look='leo', trait='cafeinado', likes='cafe', floor=2)],
         floors=[], player_floor=2),
    dict(id='atlas', name='Grupo Atlas', size='grande', ramo='Logística internacional',
         pitch='Logística no mundo todo. Você entra num time de dados: tem gente para ajudar, revisar e para quem passar trabalho.',
         learn='Funções de janela, CTE, self join, NOT EXISTS, datas, CTE recursiva', pay=280, per_day=7, base_lvl=2, max_lvl=5,
         today='2026-12-30', color='#10b981', color2='#047857', boss='helena', help='marcos',
         people=[dict(id='helena', name='Helena', role='Tech lead', look='helena', trait='perfeccionista', likes='cha', floor=9),
                 dict(id='marcos', name='Marcos', role='Dev sênior', look='marcos', trait='mentor', likes='cafe', floor=5),
                 dict(id='julia', name='Júlia', role='Analista', look='julia', trait='fofoqueiro', likes='doce', floor=5),
                 dict(id='pedro', name='Pedro', role='Estagiário', look='pedro', trait='ansioso', likes='salgado', floor=5),
                 dict(id='kenji', name='Sr. Kenji', role='Diretor geral', look='kenji', trait='focado', likes='cha', floor=9),
                 dict(id='priya', name='Priya', role='Escritório de Londres', look='priya', trait='cafeinado', likes='livro', floor=8, remote=True)],
         floors=[], player_floor=5),
]


def check_meta(m, tasks):
    bad = []
    p = PORTE[m['size']]
    if (m['base_lvl'], m['max_lvl']) != p['lv']:
        bad.append(f'níveis {m["base_lvl"]}–{m["max_lvl"]} (porte pede {p["lv"]})')
    if m['per_day'] != p['per']:
        bad.append('per_day')
    if not p['pay'][0] <= m['pay'] <= p['pay'][1]:
        bad.append('pay')
    if len(tasks) < p['minimo']:
        bad.append(f'só {len(tasks)} pedidos (mín. {p["minimo"]})')
    lv = [t['lvl'] for t in tasks]
    if m['size'] == 'pequena' and lv.count(1) < 7:
        bad.append('menos de 7 pedidos de nível 1')
    if m['size'] == 'grande' and lv.count(5) < 4:
        bad.append('menos de 4 pedidos de nível 5')
    fl = m['floors']
    if not p['andares'][0] <= len(fl) <= p['andares'][1]:
        bad.append(f'{len(fl)} andares')
    if any(f['kind'] not in KINDS for f in fl):
        bad.append('kind de andar inválido')
    if fl and fl[0]['kind'] != 'frente' or any(f['kind'] == 'frente' for f in fl[1:]):
        bad.append('"frente" tem que ser só o térreo')
    if fl[m['player_floor']]['kind'] != 'dados':
        bad.append('andar do jogador não é "dados"')
    ppl = m['people']
    if not 4 <= len(ppl) <= 6:
        bad.append(f'{len(ppl)} pessoas')
    looks = [x['look'] for x in ppl]
    if len(set(looks)) != len(looks) or any(not re.fullmatch(r'x(0\d|1\d|2[0-3])', lk) for lk in looks):
        bad.append('look repetido ou fora de x00..x23')
    ids = {x['id'] for x in ppl}
    if m['boss'] not in ids or (m['help'] and m['help'] not in ids):
        bad.append('boss/help fora da empresa')
    if m['size'] == 'grande' and not m['help']:
        bad.append('grande sem help')
    por_andar = {}
    for x in ppl:
        if x['trait'] not in TRAITS or x['likes'] not in LIKES:
            bad.append(f'{x["id"]}: trait/likes inválido')
        if not 0 <= x['floor'] < len(fl):
            bad.append(f'{x["id"]}: andar inválido')
        por_andar[x['floor']] = por_andar.get(x['floor'], 0) + 1
    if any(n > 3 for n in por_andar.values()):
        bad.append('mais de 3 pessoas num andar')
    if fl[next(x['floor'] for x in ppl if x['id'] == m['boss'])]['kind'] not in ('diretoria', 'escritorio', 'dados'):
        bad.append('chefe fora da diretoria/escritório')
    pre = {t['id'][:2] for t in tasks}
    if len(pre) != 1:
        bad.append(f'prefixos {pre}')
    for b in bad:
        print('  meta: ' + b)
    return len(bad), pre.pop() if len(pre) == 1 else None


def main():
    total = gerar_dados.main()
    metas = [dict(m) for m in ANTIGAS]
    prefixos = {'pd', 'lj', 'at'}
    pessoas = {x['id'] for m in ANTIGAS for x in m['people']}
    for eid in NOVAS:
        mod = importlib.import_module(eid)
        setup, tasks, meta = mod.build()
        assert meta['id'] == eid
        total += validate(eid, setup, tasks, meta, strict=True)
        n, pre = check_meta(meta, tasks)
        total += n
        if pre in prefixos:
            print(f'  prefixo {pre} já usado'); total += 1
        prefixos.add(pre)
        for x in meta['people']:
            if x['id'] in pessoas:
                print(f'  pessoa {x["id"]} repetida em outra empresa'); total += 1
            pessoas.add(x['id'])
        metas.append(meta)
    with open(os.path.join(DATA, 'empresas.json'), 'w') as f:
        json.dump(metas, f, ensure_ascii=False, indent=1)
    print(f'empresas.json: {len(metas)} empresas, {total} problemas no total')
    return total


if __name__ == '__main__':
    sys.exit(1 if main() else 0)
