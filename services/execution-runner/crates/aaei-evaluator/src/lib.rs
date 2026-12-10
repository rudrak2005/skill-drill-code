use aaei_protocol::{ExecutionVerdict, OutputComparator, RunnerTestCaseOutcome};

pub trait CustomChecker: Send + Sync {
    fn check(&self, input: &str, actual_stdout: &str, expected_output: &str) -> bool;
}

fn normalize_line_endings(s: &str) -> String {
    s.replace("\r\n", "\n")
}

pub fn compare_outputs(
    actual_stdout: &str,
    expected_output: &str,
    comparator: OutputComparator,
    float_tolerance: Option<f64>,
    custom_checker: Option<&dyn CustomChecker>,
) -> bool {
    match comparator {
        OutputComparator::Exact => {
            normalize_line_endings(actual_stdout).trim_end_matches('\n')
                == normalize_line_endings(expected_output).trim_end_matches('\n')
        }
        OutputComparator::WhitespaceNormalized => {
            let mut a = actual_stdout.split_whitespace();
            let mut e = expected_output.split_whitespace();
            loop {
                match (a.next(), e.next()) {
                    (None, None) => return true,
                    (Some(x), Some(y)) if x == y => continue,
                    _ => return false,
                }
            }
        }
        OutputComparator::FloatTolerance => {
            let tol = float_tolerance.unwrap_or(1e-6).max(0.0);
            let mut a = actual_stdout.split_whitespace();
            let mut e = expected_output.split_whitespace();
            loop {
                match (a.next(), e.next()) {
                    (None, None) => return true,
                    (Some(x), Some(y)) => {
                        if x == y {
                            continue;
                        }
                        match (x.parse::<f64>(), y.parse::<f64>()) {
                            (Ok(ax), Ok(ey)) if ax.is_finite() && ey.is_finite() => {
                                let diff = (ax - ey).abs();
                                let limit = tol.max(tol * ey.abs());
                                if diff > limit {
                                    return false;
                                }
                            }
                            _ => return false,
                        }
                    }
                    _ => return false,
                }
            }
        }
        OutputComparator::CustomChecker => {
            if let Some(checker) = custom_checker {
                checker.check("", actual_stdout, expected_output)
            } else {
                compare_outputs(
                    actual_stdout,
                    expected_output,
                    OutputComparator::WhitespaceNormalized,
                    None,
                    None,
                )
            }
        }
    }
}

pub fn evaluate_test_verdict(
    runtime_verdict: ExecutionVerdict,
    actual_stdout: &str,
    expected_output: &str,
    comparator: OutputComparator,
    float_tolerance: Option<f64>,
    custom_checker: Option<&dyn CustomChecker>,
) -> ExecutionVerdict {
    if runtime_verdict != ExecutionVerdict::Accepted {
        return runtime_verdict;
    }
    if compare_outputs(
        actual_stdout,
        expected_output,
        comparator,
        float_tolerance,
        custom_checker,
    ) {
        ExecutionVerdict::Accepted
    } else {
        ExecutionVerdict::WrongAnswer
    }
}

pub fn aggregate_verdict(outcomes: &[RunnerTestCaseOutcome]) -> ExecutionVerdict {
    outcomes
        .iter()
        .map(|o| o.verdict)
        .max_by_key(|v| v.precedence())
        .unwrap_or(ExecutionVerdict::Accepted)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct SumChecker;
    impl CustomChecker for SumChecker {
        fn check(&self, _input: &str, actual: &str, expected: &str) -> bool {
            let a_sum: i64 = actual.split_whitespace().filter_map(|s| s.parse::<i64>().ok()).sum();
            let e_sum: i64 = expected.split_whitespace().filter_map(|s| s.parse::<i64>().ok()).sum();
            a_sum == e_sum
        }
    }

    #[test]
    fn exact_and_whitespace_comparators_handle_crlf_and_spacing() {
        assert!(compare_outputs("1 2\r\n", "1 2\n", OutputComparator::Exact, None, None));
        assert!(!compare_outputs("1  2\n", "1 2\n", OutputComparator::Exact, None, None));
        assert!(compare_outputs("  1   2 \n 3 ", "1 2 3", OutputComparator::WhitespaceNormalized, None, None));
    }

    #[test]
    fn float_tolerance_compares_within_epsilon() {
        assert!(compare_outputs(
            "3.1415926",
            "3.1415929",
            OutputComparator::FloatTolerance,
            Some(1e-6),
            None
        ));
        assert!(!compare_outputs(
            "3.14",
            "3.15",
            OutputComparator::FloatTolerance,
            Some(1e-6),
            None
        ));
    }

    #[test]
    fn custom_checker_and_wrong_answer_evaluation() {
        let checker = SumChecker;
        assert_eq!(
            evaluate_test_verdict(
                ExecutionVerdict::Accepted,
                "2 3",
                "5",
                OutputComparator::CustomChecker,
                None,
                Some(&checker),
            ),
            ExecutionVerdict::Accepted
        );
        assert_eq!(
            evaluate_test_verdict(
                ExecutionVerdict::Accepted,
                "99",
                "42",
                OutputComparator::WhitespaceNormalized,
                None,
                None,
            ),
            ExecutionVerdict::WrongAnswer
        );
        // Runtime error must not be overridden to WrongAnswer
        assert_eq!(
            evaluate_test_verdict(
                ExecutionVerdict::RuntimeError,
                "99",
                "42",
                OutputComparator::WhitespaceNormalized,
                None,
                None,
            ),
            ExecutionVerdict::RuntimeError
        );
    }
}
