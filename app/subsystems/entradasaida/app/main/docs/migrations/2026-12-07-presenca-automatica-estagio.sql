ALTER TABLE restricao
    MODIFY COLUMN tipo_registro ENUM('entrada', 'saida', 'estagio', 'todos', 'presenca_estagio')
    NOT NULL DEFAULT 'todos';

INSERT INTO restricao (nome, tipo_registro, modo, hora_inicio, hora_fim)
SELECT 'Estágio integral - 3º ano', 'presenca_estagio', 'bloquear', '00:00:00', '23:59:00'
WHERE NOT EXISTS (
    SELECT 1
    FROM restricao
    WHERE nome = 'Estágio integral - 3º ano'
      AND tipo_registro = 'presenca_estagio'
);

-- JOGAR NO BANCO