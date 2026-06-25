import { useMemo } from 'react';
import type { Employee } from '../types';

export function useSearchIndex(employees: Employee[]) {
  const index = useMemo(() => {
    const termMap = new Map<string, Set<string>>(); // Maps term to set of EmployeeIDs
    const employeeMap = new Map<string, Employee>(); // Maps EmployeeID to Employee for fast retrieval

    employees.forEach(emp => {
      const empId = String(emp.EmployeeID || '').trim();
      if (!empId) return;

      const empIdLower = empId.toLowerCase();
      employeeMap.set(empIdLower, emp);

      // Collect search targets
      const targets = [
        String(emp.FullName || '').toLowerCase(),
        empIdLower,
        String(emp.SlNo || '').toLowerCase()
      ];

      const seenTerms = new Set<string>();

      targets.forEach(target => {
        // Index full strings, individual words, and their prefixes
        const words = target.split(/[\s\-_]+/);
        words.forEach(word => {
          if (!word) return;
          
          // Generate all prefixes of the word
          for (let i = 1; i <= word.length; i++) {
            const prefix = word.substring(0, i);
            if (!seenTerms.has(prefix)) {
              seenTerms.add(prefix);
              if (!termMap.has(prefix)) {
                termMap.set(prefix, new Set());
              }
              termMap.get(prefix)!.add(empIdLower);
            }
          }
        });

        // Also index full target substrings (e.g. for complete name search)
        for (let i = 0; i < target.length; i++) {
          for (let j = i + 2; j <= Math.min(target.length, i + 8); j++) {
            const sub = target.substring(i, j);
            if (!seenTerms.has(sub)) {
              seenTerms.add(sub);
              if (!termMap.has(sub)) {
                termMap.set(sub, new Set());
              }
              termMap.get(sub)!.add(empIdLower);
            }
          }
        }
      });
    });

    return { termMap, employeeMap, allIds: employees.map(e => String(e.EmployeeID || '')).filter(Boolean) };
  }, [employees]);

  const search = (query: string): Employee[] => {
    const cleanQuery = query.trim().toLowerCase();
    if (!cleanQuery) return employees;

    const terms = cleanQuery.split(/\s+/).filter(Boolean);
    if (terms.length === 0) return employees;

    let resultIds: Set<string> | null = null;

    for (const term of terms) {
      const matchingIds = index.termMap.get(term);
      if (!matchingIds) {
        // No match for this term, intersection is empty
        return [];
      }

      if (resultIds === null) {
        resultIds = new Set(matchingIds);
      } else {
        // Intersect
        const newIntersect = new Set<string>();
        for (const id of resultIds) {
          if (matchingIds.has(id)) {
            newIntersect.add(id);
          }
        }
        resultIds = newIntersect;
        if (resultIds.size === 0) return [];
      }
    }

    if (!resultIds) return [];

    // Convert matching IDs back to employee objects
    const results: Employee[] = [];
    employees.forEach(emp => {
      const empIdStr = String(emp.EmployeeID || '').trim().toLowerCase();
      if (empIdStr && resultIds!.has(empIdStr)) {
        results.push(emp);
      }
    });

    return results;
  };

  return { search };
}
