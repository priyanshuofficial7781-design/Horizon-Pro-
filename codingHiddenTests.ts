import { CodingLanguage } from '../src/types/horizon';

export interface HiddenTestCase {
  id: string;
  label: string;
  input: string;
  expectedOutput: string;
}

export const HIDDEN_CODING_TESTS: Record<
  string,
  {
    language?: CodingLanguage;
    tests: HiddenTestCase[];
  }
> = {
  js_two_sum: {
    tests: [
      { id: 'ht_1', label: 'Duplicate values sum', input: JSON.stringify([[3, 3], 6]), expectedOutput: '[0,1]' },
      { id: 'ht_2', label: 'Negative numbers', input: JSON.stringify([[-3, 4, 3, 90], 0]), expectedOutput: '[0,2]' },
    ],
  },
  js_valid_parentheses: {
    tests: [
      { id: 'ht_1', label: 'Unclosed openers', input: JSON.stringify(['(((']), expectedOutput: 'false' },
      { id: 'ht_2', label: 'Complex valid nesting', input: JSON.stringify(['{[()()]}']), expectedOutput: 'true' },
    ],
  },
  js_max_subarray: {
    tests: [
      { id: 'ht_1', label: 'Single negative element', input: JSON.stringify([[-7]]), expectedOutput: '-7' },
      { id: 'ht_2', label: 'Whole array positive', input: JSON.stringify([[1, 2, 3, 4]]), expectedOutput: '10' },
    ],
  },
  js_binary_search: {
    tests: [
      { id: 'ht_1', label: 'All identical elements', input: JSON.stringify([[5, 5, 5, 5], 5]), expectedOutput: '0' },
      { id: 'ht_2', label: 'Empty array', input: JSON.stringify([[], 9]), expectedOutput: '-1' },
    ],
  },
  sql_top_students: {
    tests: [
      {
        id: 'ht_sql_1',
        label: 'Verified completed tracks ranking',
        input: 'seeded_db',
        expectedOutput: JSON.stringify([
          ['DSA', 2],
          ['Cyber', 1],
          ['SQL', 1],
        ]),
      },
    ],
  },
  sql_having_average: {
    tests: [
      {
        id: 'ht_sql_2',
        label: 'Verified HAVING >= 80 threshold',
        input: 'seeded_db',
        expectedOutput: JSON.stringify([
          ['DBMS', 87.5],
          ['CN', 84],
        ]),
      },
    ],
  },
  html_accessible_card: {
    tests: [
      { id: 'ht_dom_1', label: 'Paragraph inside article', input: 'selector:article p', expectedOutput: 'exists' },
    ],
  },
  css_flex_navbar: {
    tests: [
      { id: 'ht_css_1', label: 'Justify-content space-between', input: 'style:.navbar|justifyContent=space-between', expectedOutput: 'space-between' },
    ],
  },
  js_merge_intervals: {
    tests: [
      { id: 'ht_mi_1', label: 'Unsorted nested interval', input: JSON.stringify([[[1, 10], [2, 3], [4, 5]]]), expectedOutput: '[[1,10]]' },
    ],
  },
  js_bfs_shortest_path: {
    tests: [
      { id: 'ht_g_1', label: 'Source equals destination', input: JSON.stringify([3, [[0, 1]], 1, 1]), expectedOutput: '0' },
    ],
  },
};
