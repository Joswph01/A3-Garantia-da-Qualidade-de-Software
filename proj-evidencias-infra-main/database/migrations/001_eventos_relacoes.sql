-- Eventos com N areas, N horarios (ocorrencias), N professores, relatorio qualitativo e projeto de extensao.
-- Idempotente: pode ser executado mais de uma vez.
-- Aplicar: npm run db:migrate (usa DATABASE_URL ou backend/.env)

CREATE TABLE IF NOT EXISTS projeto_extensao (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(180) NOT NULL,
    status VARCHAR(1) NOT NULL DEFAULT 'A' CHECK (status IN ('A', 'I')),
    idusuario INT NULL,
    dtcadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_projeto_extensao_nome UNIQUE (nome)
);

-- Colunas que antes eram criadas em tempo de execucao pela API.
ALTER TABLE evento ADD COLUMN IF NOT EXISTS idareacurso INT NULL;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS publicoalvo VARCHAR(255) NULL;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS cargahoraria DECIMAL(6, 2) NULL;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS qtdprofessores INT NOT NULL DEFAULT 0;

ALTER TABLE evento ADD COLUMN IF NOT EXISTS relatorioqualitativo TEXT NULL;
ALTER TABLE evento ADD COLUMN IF NOT EXISTS idprojetoextensao INT NULL REFERENCES projeto_extensao (id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS evento_area (
    idevento INT NOT NULL REFERENCES evento (id) ON DELETE CASCADE,
    idareacurso INT NOT NULL REFERENCES areacurso (id) ON DELETE CASCADE,
    PRIMARY KEY (idevento, idareacurso)
);

CREATE TABLE IF NOT EXISTS evento_professor (
    id SERIAL PRIMARY KEY,
    idevento INT NOT NULL REFERENCES evento (id) ON DELETE CASCADE,
    nome VARCHAR(180) NOT NULL,
    idusuario INT NULL REFERENCES usuario (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_evento_professor_evento ON evento_professor (idevento);

-- Cada horario do evento. Local/sala por ocorrencia, referenciando os cadastros.
CREATE TABLE IF NOT EXISTS evento_ocorrencia (
    id SERIAL PRIMARY KEY,
    idevento INT NOT NULL REFERENCES evento (id) ON DELETE CASCADE,
    inicio TIMESTAMP NOT NULL,
    fim TIMESTAMP NULL,
    idlocal INT NULL REFERENCES cadastro_local (id) ON DELETE SET NULL,
    idsala INT NULL REFERENCES sala (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS ix_evento_ocorrencia_evento ON evento_ocorrencia (idevento);
CREATE INDEX IF NOT EXISTS ix_evento_ocorrencia_inicio ON evento_ocorrencia (inicio);

-- Migracao dos dados existentes ------------------------------------------------

-- Locais/salas digitados em eventos antigos que nao existem no cadastro.
INSERT INTO cadastro_local (nome)
SELECT DISTINCT TRIM(e."local") FROM evento e WHERE TRIM(e."local") <> ''
ON CONFLICT (nome) DO NOTHING;

INSERT INTO sala (nome)
SELECT DISTINCT TRIM(e.sala) FROM evento e WHERE TRIM(e.sala) <> ''
ON CONFLICT (nome) DO NOTHING;

-- Uma ocorrencia por evento antigo (data unica, sem hora de fim).
INSERT INTO evento_ocorrencia (idevento, inicio, fim, idlocal, idsala)
SELECT e.id, e.data, NULL, l.id, s.id
FROM evento e
LEFT JOIN cadastro_local l ON l.nome = TRIM(e."local") AND TRIM(e."local") <> ''
LEFT JOIN sala s ON s.nome = TRIM(e.sala) AND TRIM(e.sala) <> ''
WHERE NOT EXISTS (SELECT 1 FROM evento_ocorrencia o WHERE o.idevento = e.id);

INSERT INTO evento_area (idevento, idareacurso)
SELECT e.id, e.idareacurso FROM evento e WHERE e.idareacurso IS NOT NULL
ON CONFLICT DO NOTHING;
