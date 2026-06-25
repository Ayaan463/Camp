self.onmessage = function(e) {
  const employees = e.data;
  const stats = {
    Anthropometric: 0,
    VitalSigns: 0,
    BloodTest: 0,
    UrineTest: 0,
    SputumTest: 0,
    StoolTest: 0,
    Audiometry: 0,
    Spirometry: 0,
    ECG: 0,
    Xray: 0,
    ColorBlindness: 0,
    Vaccine: 0,
  };
  
  const trimString = (val: any): string => {
    if (val === null || val === undefined) return '';
    return String(val).trim();
  };

  const isMatch = (val: any, targets: string[]) => {
    const normalized = trimString(val).toLowerCase();
    return targets.some(target => target.toLowerCase() === normalized);
  };
  
  employees.forEach((emp: any) => {
    if (trimString(emp.Height) || trimString(emp.Weight)) stats.Anthropometric++;
    if (trimString(emp.BP) || trimString(emp.Pulse)) stats.VitalSigns++;
    if (isMatch(emp.BloodTest, ['Done', 'Collected'])) stats.BloodTest++;
    if (isMatch(emp.UrineTest, ['Done', 'Collected'])) stats.UrineTest++;
    if (isMatch(emp.SputumTest, ['Done', 'Collected'])) stats.SputumTest++;
    if (isMatch(emp.StoolTest, ['Done', 'Collected'])) stats.StoolTest++;
    if (trimString(emp.AudiometryRightEar) || 
        trimString(emp.AudiometryLeftEar) || 
        isMatch(emp.Deaf, ['yes'])) {
      stats.Audiometry++;
    }
    if (isMatch(emp.Spirometry, ['Done'])) stats.Spirometry++;
    if (isMatch(emp.ECG, ['Done'])) stats.ECG++;
    if (isMatch(emp.Xray, ['Done'])) stats.Xray++;
    if (isMatch(emp.ColorBlindness, ['Normal', 'Abnormal'])) stats.ColorBlindness++;
    if (isMatch(emp.Vaccine, ['Done'])) stats.Vaccine++;
  });
  
  self.postMessage(stats);
};
export {};
