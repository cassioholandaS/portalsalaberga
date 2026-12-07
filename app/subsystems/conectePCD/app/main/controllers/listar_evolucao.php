<?php

require_once __DIR__ . '/../auth.php';
requireLogin(['master', 'aee', 'apoio', 'responsavel']);

header('Content-Type: application/json; charset=utf-8');

function calcularEvolucaoGeral(array $avaliacoes): array
{
    $registros = [];
    foreach ($avaliacoes as $avaliacao) {
        $registroId = (int) ($avaliacao['registro_id'] ?? 0);
        if ($registroId <= 0) {
            continue;
        }

        $chave = (int) $avaliacao['aluno_id'] . '|' . $registroId;
        $registros[$chave]['aluno_id'] = (int) $avaliacao['aluno_id'];
        $registros[$chave]['data'] = $avaliacao['data'];
        $registros[$chave]['periodo'] = strtolower(trim((string) ($avaliacao['periodo'] ?? '')));
        $registros[$chave]['respostas'][] = $avaliacao;
    }

    $dias = [];
    foreach ($registros as $registro) {
        $pesoTotal = 0;
        $pontuacao = 0;
        $quesitos = [];

        foreach ($registro['respostas'] as $resposta) {
            $peso = max(1, (int) $resposta['peso']);
            $valencia = max(-1, min(1, (int) $resposta['valencia']));
            $pontos = $peso * $valencia;
            $pesoTotal += $peso;
            $pontuacao += $pontos;
            $quesitos[(int) $resposta['quesito_id']] = [
                'id' => (int) $resposta['quesito_id'],
                'titulo' => $resposta['quesito'],
                'peso' => $peso,
                'valencia' => $valencia,
                'pontos' => $pontos,
            ];
        }

        if ($pesoTotal === 0) {
            continue;
        }

        $chaveDia = $registro['aluno_id'] . '|' . $registro['data'];
        if (!isset($dias[$chaveDia])) {
            $dias[$chaveDia] = [
                'aluno_id' => $registro['aluno_id'],
                'data' => $registro['data'],
                'peso_obtido' => 0,
                'peso_maximo' => 0,
                'avaliacoes' => 0,
                'periodos_avaliados' => [],
                'quesitos' => [],
            ];
        }

        if ($registro['periodo'] !== '') {
            $dias[$chaveDia]['periodos_avaliados'][$registro['periodo']] = true;
        }
        $dias[$chaveDia]['peso_obtido'] += $pontuacao;
        $dias[$chaveDia]['peso_maximo'] += $pesoTotal;
        $dias[$chaveDia]['avaliacoes']++;
        foreach ($quesitos as $quesito) {
            $id = $quesito['id'];
            if (!isset($dias[$chaveDia]['quesitos'][$id])) {
                $dias[$chaveDia]['quesitos'][$id] = [
                    'id' => $id,
                    'titulo' => $quesito['titulo'],
                    'peso_total' => 0,
                    'valencia_total' => 0,
                    'pontos_total' => 0,
                    'avaliacoes' => 0,
                ];
            }
            $dias[$chaveDia]['quesitos'][$id]['peso_total'] += $quesito['peso'];
            $dias[$chaveDia]['quesitos'][$id]['valencia_total'] += $quesito['valencia'];
            $dias[$chaveDia]['quesitos'][$id]['pontos_total'] += $quesito['pontos'];
            $dias[$chaveDia]['quesitos'][$id]['avaliacoes']++;
        }
    }

    $resultado = [];
    foreach ($dias as $dia) {
        $quesitos = [];
        foreach ($dia['quesitos'] as $quesito) {
            $totalAvaliacoes = $quesito['avaliacoes'];
            $quesitos[] = [
                'id' => $quesito['id'],
                'titulo' => $quesito['titulo'],
                'peso' => $quesito['peso_total'] / $totalAvaliacoes,
                'valencia' => $quesito['valencia_total'] / $totalAvaliacoes,
                'pontos' => $quesito['pontos_total'] / $totalAvaliacoes,
                // Cada quesito recebe sua parcela do índice geral diário.
                'percentual' => (($quesito['pontos_total'] + $quesito['peso_total']) / (2 * $dia['peso_maximo'])) * 100,
            ];
        }
        usort($quesitos, static fn(array $a, array $b): int => strcasecmp($a['titulo'], $b['titulo']));
        // ID = (Peso Obtido + Peso Máximo) / (2 x Peso Máximo) x 100.
        $indice = (($dia['peso_obtido'] + $dia['peso_maximo']) / (2 * $dia['peso_maximo'])) * 100;
        $resultado[] = [
            'aluno_id' => $dia['aluno_id'],
            'data' => $dia['data'],
            'indice' => $indice,
            'avaliacoes' => $dia['avaliacoes'],
            'periodos_avaliados' => count($dia['periodos_avaliados']),
            'quesitos' => $quesitos,
        ];
    }

    usort($resultado, static fn(array $a, array $b): int => $a['aluno_id'] <=> $b['aluno_id'] ?: strcmp($a['data'], $b['data']));
    return $resultado;
}

function calcularEvolucaoGeralPorPeriodo(array $dias): array
{
    $periodos = [
        'diario' => ['dias' => 1, 'meses' => 0],
        'semanal' => ['dias' => 7, 'meses' => 0],
        'mensal' => ['dias' => 0, 'meses' => 1],
        'bimestral' => ['dias' => 0, 'meses' => 2],
        'semestral' => ['dias' => 0, 'meses' => 6],
        'anual' => ['dias' => 0, 'meses' => 12],
    ];
    $porAluno = [];
    foreach ($dias as $dia) {
        $porAluno[$dia['aluno_id']][] = $dia;
    }

    $resultado = [];
    foreach ($porAluno as $alunoId => $diasAluno) {
        usort($diasAluno, static fn(array $a, array $b): int => strcmp($a['data'], $b['data']));
        $dataFinalTexto = $diasAluno[count($diasAluno) - 1]['data'];
        $dataFinal = DateTimeImmutable::createFromFormat('!Y-m-d', $dataFinalTexto);

        foreach ($periodos as $periodo => $configuracao) {
            $dataInicio = $dataFinal;
            if ($configuracao['dias'] > 1) {
                $dataInicio = $dataFinal->modify('-' . ($configuracao['dias'] - 1) . ' days');
            } elseif ($configuracao['meses'] > 0) {
                $diaDoMes = (int) $dataFinal->format('j');
                $primeiroDiaMes = $dataFinal->modify('first day of this month')->modify('-' . $configuracao['meses'] . ' months');
                $ultimoDiaMes = (int) $primeiroDiaMes->format('t');
                $dataInicio = $primeiroDiaMes->setDate(
                    (int) $primeiroDiaMes->format('Y'),
                    (int) $primeiroDiaMes->format('n'),
                    min($diaDoMes, $ultimoDiaMes)
                );
            }

            $dataInicioTexto = $dataInicio->format('Y-m-d');
            $pontosPeriodo = array_values(array_filter(
                $diasAluno,
                static fn(array $dia): bool => $dia['data'] >= $dataInicioTexto && $dia['data'] <= $dataFinalTexto
            ));
            if (!$pontosPeriodo) {
                continue;
            }

            $datasAvaliadas = array_fill_keys(array_column($pontosPeriodo, 'data'), true);
            $diasUteisEsperados = 0;
            $diasUteisAvaliados = 0;
            if ($periodo === 'diario') {
                $diasUteisEsperados = 1;
                $diasUteisAvaliados = count($pontosPeriodo);
            } else {
                for ($data = $dataInicio; $data <= $dataFinal; $data = $data->modify('+1 day')) {
                    if ((int) $data->format('N') > 5) {
                        continue;
                    }
                    $diasUteisEsperados++;
                    if (isset($datasAvaliadas[$data->format('Y-m-d')])) {
                        $diasUteisAvaliados++;
                    }
                }
            }

            $indiceTotal = 0;
            $quesitos = [];
            foreach ($pontosPeriodo as $ponto) {
                $indiceTotal += $ponto['indice'];
                foreach ($ponto['quesitos'] as $quesito) {
                    $id = $quesito['id'];
                    if (!isset($quesitos[$id])) {
                        $quesitos[$id] = [
                            'id' => $id,
                            'titulo' => $quesito['titulo'],
                            'peso_total' => 0,
                            'valencia_total' => 0,
                            'pontos_total' => 0,
                            'percentual_total' => 0,
                            'dias_avaliados' => 0,
                        ];
                    }
                    $quesitos[$id]['peso_total'] += $quesito['peso'];
                    $quesitos[$id]['valencia_total'] += $quesito['valencia'];
                    $quesitos[$id]['pontos_total'] += $quesito['pontos'];
                    $quesitos[$id]['percentual_total'] += $quesito['percentual'];
                    $quesitos[$id]['dias_avaliados']++;
                }
            }

            $quesitosPeriodo = [];
            foreach ($quesitos as $quesito) {
                $quesitosPeriodo[] = [
                    'id' => $quesito['id'],
                    'titulo' => $quesito['titulo'],
                    'peso' => $quesito['peso_total'] / $quesito['dias_avaliados'],
                    'valencia' => $quesito['valencia_total'] / $quesito['dias_avaliados'],
                    'pontos' => $quesito['pontos_total'] / $quesito['dias_avaliados'],
                    'percentual' => $quesito['percentual_total'] / count($pontosPeriodo),
                ];
            }
            usort($quesitosPeriodo, static fn(array $a, array $b): int => strcasecmp($a['titulo'], $b['titulo']));
            $resumo = [
                'aluno_id' => (int) $alunoId,
                'periodo' => $periodo,
                'data_inicio' => $pontosPeriodo[0]['data'],
                'data_fim' => $pontosPeriodo[count($pontosPeriodo) - 1]['data'],
                'dias_avaliados' => count($pontosPeriodo),
                'dias_uteis_avaliados' => $diasUteisAvaliados,
                'dias_uteis_esperados' => $diasUteisEsperados,
                'indice' => $indiceTotal / count($pontosPeriodo),
                'quesitos' => $quesitosPeriodo,
            ];
            if ($periodo === 'diario') {
                $resumo['periodos_avaliados'] = (int) ($pontosPeriodo[0]['periodos_avaliados'] ?? 0);
            }
            $resultado[] = $resumo;
        }
    }

    return $resultado;
}

try {
    require_once __DIR__ . '/../config/database.php';

    $tipoUsuario = $_SESSION['tipo'] ?? 'responsavel';
    $idUsuario = (int) ($_SESSION['usuario_id'] ?? 0);

    if ($tipoUsuario === 'apoio') {
        $sql = "SELECT r.id AS registro_id, r.aluno_id, r.data, r.periodo, r.criado_em AS data_hora_registro, q.id AS quesito_id,
                       q.titulo AS quesito, a.avaliacao, a.valencia, a.peso, a.nota, a.observacao
                FROM registros_apoio r
                INNER JOIN respostas_apoio a ON a.registro_id = r.id
                INNER JOIN quesitos_avaliacao q ON q.id = a.quesito_id
                INNER JOIN alunos al ON al.id = r.aluno_id
                WHERE al.id_apoio = ?
                ORDER BY r.data, r.criado_em, r.id, q.titulo";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$idUsuario]);
    } else {
        $sql = "SELECT r.id AS registro_id, r.aluno_id, r.data, r.periodo, r.criado_em AS data_hora_registro, q.id AS quesito_id,
                       q.titulo AS quesito, a.avaliacao, a.valencia, a.peso, a.nota, a.observacao
                FROM registros_apoio r
                INNER JOIN respostas_apoio a ON a.registro_id = r.id
                INNER JOIN quesitos_avaliacao q ON q.id = a.quesito_id
                ORDER BY r.data, r.criado_em, r.id, q.titulo";
        $stmt = $pdo->query($sql);
    }

    $avaliacoes = $stmt->fetchAll(PDO::FETCH_ASSOC);
    $avisos = [];
    try {
        if ($tipoUsuario === 'apoio') {
            $sqlFrequencias = "SELECT f.aluno_id, f.data, f.presente, f.criado_em AS data_hora_registro,
                                      u.nome AS usuario_nome
                               FROM frequencia_apoio f
                               INNER JOIN alunos al ON al.id = f.aluno_id
                               LEFT JOIN usuarios u ON u.id = f.usuario_id
                               WHERE al.id_apoio = ?
                               ORDER BY f.data, f.criado_em, f.id";
            $stmtFrequencias = $pdo->prepare($sqlFrequencias);
            $stmtFrequencias->execute([$idUsuario]);
        } else {
            $sqlFrequencias = "SELECT f.aluno_id, f.data, f.presente, f.criado_em AS data_hora_registro,
                                      u.nome AS usuario_nome
                               FROM frequencia_apoio f
                               LEFT JOIN usuarios u ON u.id = f.usuario_id
                               ORDER BY f.data, f.criado_em, f.id";
            $stmtFrequencias = $pdo->query($sqlFrequencias);
        }

        $frequencias = array_map(static function (array $frequencia): array {
            $frequencia['presente'] = (int) $frequencia['presente'];
            return $frequencia;
        }, $stmtFrequencias->fetchAll(PDO::FETCH_ASSOC));
    } catch (PDOException $e) {
        $codigoMysql = (int) ($e->errorInfo[1] ?? 0);
        if ($e->getCode() !== '42S02' && $codigoMysql !== 1146) {
            throw $e;
        }

        error_log('Tabela frequencia_apoio ausente ao carregar relatórios do PCD: ' . $e->getMessage());
        $frequencias = [];
        $avisos[] = 'A frequência ainda não está disponível. Execute docs/atualizar_banco_pcd.sql no banco do sistema PCD.';
    }

    $evolucaoGeral = calcularEvolucaoGeral($avaliacoes);
    echo json_encode([
        'avaliacoes' => $avaliacoes,
        'evolucao_geral' => $evolucaoGeral,
        'evolucao_geral_periodos' => calcularEvolucaoGeralPorPeriodo($evolucaoGeral),
        'frequencias' => $frequencias,
        'avisos' => $avisos,
    ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
} catch (Throwable $e) {
    error_log('Erro ao carregar relatórios de evolução do PCD: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Não foi possível carregar os relatórios. Verifique a configuração do banco de dados do sistema PCD.',
    ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
}