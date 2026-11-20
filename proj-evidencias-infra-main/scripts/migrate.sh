#!/usr/bin/env bash
# Aplica os arquivos de database/migrations/ que ainda nao rodaram neste banco.
#
# Cada migration roda dentro de UMA transacao: se qualquer comando falhar, nada
# daquele arquivo fica aplicado e o deploy para. Nao existe "meio migrado".
#
# O controle do que ja rodou fica na tabela schema_migrations, dentro do proprio
# banco - nao no repositorio. E por isso que voce pode rodar isso quantas vezes
# quiser sem efeito colateral.
set -euo pipefail

: "${PROJECT_NAME:?PROJECT_NAME nao definido}"

CONTAINER="${PROJECT_NAME}-db"
MIGRATIONS_DIR="$(dirname "$0")/../database/migrations"

psql_run() {
    docker exec -i "$CONTAINER" \
        psql -v ON_ERROR_STOP=1 -U "$PROJECT_NAME" -d "$PROJECT_NAME" "$@"
}

# Espera o banco aceitar conexao. O --wait do compose ja deveria garantir isso,
# mas um segundo check aqui e barato e evita falha de corrida em start frio.
for i in $(seq 1 30); do
    if docker exec "$CONTAINER" pg_isready -U "$PROJECT_NAME" -d "$PROJECT_NAME" >/dev/null 2>&1; then
        break
    fi
    [ "$i" = "30" ] && { echo "[migrate] banco nao respondeu em 30s"; exit 1; }
    sleep 1
done

psql_run -q <<'SQL'
CREATE TABLE IF NOT EXISTS schema_migrations (
    version    TEXT PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
SQL

shopt -s nullglob
for file in $(printf '%s\n' "$MIGRATIONS_DIR"/*.sql | sort); do
    version="$(basename "$file" .sql)"

    applied="$(psql_run -tAc \
        "SELECT 1 FROM schema_migrations WHERE version = '${version}'")"
    if [ "$applied" = "1" ]; then
        echo "[migrate] $version ja aplicada, pulando"
        continue
    fi

    echo "[migrate] aplicando $version"
    # BEGIN/COMMIT explicitos: o registro em schema_migrations so existe se todo
    # o SQL do arquivo tiver passado.
    {
        echo "BEGIN;"
        cat "$file"
        echo "INSERT INTO schema_migrations (version) VALUES ('${version}');"
        echo "COMMIT;"
    } | psql_run -q

    echo "[migrate] $version OK"
done

echo "[migrate] banco atualizado"