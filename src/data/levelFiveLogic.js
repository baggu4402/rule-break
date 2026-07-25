export function evaluateStatements(candidate) {
  const statementA = candidate === 'B'

  return {
    A: statementA,
    B: candidate !== 'C',
    C: !statementA,
  }
}

export function countTrueStatements(candidate) {
  return Object.values(evaluateStatements(candidate)).filter(Boolean).length
}

export function isValidCandidate(candidate) {
  return countTrueStatements(candidate) === 1
}
