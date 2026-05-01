const fs = require('fs');
const path = require('path');
const { PDFDocument, rgb } = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');
const lvovich = require('lvovich');

// ==================== НАСТРОЙКИ ====================
const ENV = {
	outputDir: 'output',
	fontSize: 58,
	minFontSize: 30,
	fontPath: 'input/font.ttf',
}

const COLORS = {
	gold: '#d8b541',
	silver: '#a8a8a8',
	copper: '#e36f0c',
	diamond: '#3cbbd0',
}

const configSert = {
  outputAdded: 'serts',
  inputPdf: 'input/sert.pdf',
  namesTxt: 'input/serts_names.txt',
  outputPattern: 'sert_{}.pdf',
  useNameAsFile: true,
  rect: {
    left: 30,
    top: 378.61,
    right: 565.27,
    bottom: 423,
  },
  colorHex: COLORS.gold,
  needDeclination: true,
};
const configI = {
  outputAdded: 'I',
  inputPdf: 'input/I.pdf',
  namesTxt: 'input/I_names.txt',
  outputPattern: 'I_{}.pdf',
  useNameAsFile: true,
  rect: {
    left: 30,
    top: 378.61,
    right: 565.27,
    bottom: 423,
  },
  colorHex: COLORS.gold,
  needDeclination: false,
};
const configII = {
  outputAdded: 'II',
  inputPdf: 'input/II.pdf',
  namesTxt: 'input/II_names.txt',
  outputPattern: 'II_{}.pdf',
  useNameAsFile: true,
  rect: {
    left: 30,
    top: 378.61,
    right: 565.27,
    bottom: 423,
  },
  colorHex: COLORS.silver,
  needDeclination: false,
};
const configIII = {
  outputAdded: 'III',
  inputPdf: 'input/III.pdf',
  namesTxt: 'input/III_names.txt',
  outputPattern: 'III_{}.pdf',
  useNameAsFile: true,
  rect: {
    left: 30,
    top: 378.61,
    right: 565.27,
    bottom: 423,
  },
  colorHex: COLORS.copper,
  needDeclination: false,
};
const configGrand = {
  outputAdded: 'grands',
  inputPdf: 'input/grand.pdf',
  namesTxt: 'input/grand_names.txt',
  outputPattern: 'grand_{}.pdf',
  useNameAsFile: true,
  rect: {
    left: 30,
    top: 468.61,
    right: 565.27,
    bottom: 513,
  },
  colorHex: COLORS.diamond,
  needDeclination: false,
};


const configs = [configSert, configI, configII, configIII, configGrand]
// ====================================================

function hexToRgb(hex) {
  const cleanHex = hex.replace(/^#/, '');
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
  return { r, g, b };
}

function findOptimalFontSize(name, font, maxFontSize, minFontSize, maxWidth) {
  let fontSize = maxFontSize;
  while (fontSize >= minFontSize) {
    const textWidth = font.widthOfTextAtSize(name, fontSize);
    if (textWidth <= maxWidth) return fontSize;
    fontSize -= 1;
  }
  console.warn(`Имя "${name}" не помещается даже с минимальным шрифтом ${minFontSize}pt. Будет использован минимальный размер.`);
  return minFontSize;
}

function declineToDative(config, name) {
  if (!config.needDeclination) return name;
  try {
    const nameObj = {
      first: name.split(' ')[1],
      last: name.split(' ')[0],
    }
    
    const resultObj = lvovich.incline(nameObj, 'dative');
    if (nameObj.first === 'Любовь') resultObj.first = 'Любови';
    const result = `${resultObj.last} ${resultObj.first}`
    return (result && typeof result === 'string') ? result : name;
  } catch (e) {
    console.warn(`Не удалось склонять имя "${name}": ${e.message}. Оставляем как есть.`);
    return name;
  }
}

async function main(config) {
  if (!fs.existsSync(ENV.outputDir)) {
    fs.mkdirSync(ENV.outputDir, { recursive: true });
  }
  if (!fs.existsSync(path.join(ENV.outputDir, config.outputAdded))) {
    fs.mkdirSync(path.join(ENV.outputDir, config.outputAdded), { recursive: true });
  }
    if (!fs.existsSync(path.join(ENV.outputDir, 'checks'))) {
      fs.mkdirSync(path.join(ENV.outputDir, 'checks'), { recursive: true });
    }

  const sourcePdfBytes = fs.readFileSync(config.inputPdf);
  const sourcePdf = await PDFDocument.load(sourcePdfBytes);

  const namesText = fs.readFileSync(config.namesTxt, 'utf8');
  const names = namesText
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0);
  console.log(`Найдено имён: ${names.length}`);

  const firstPage = sourcePdf.getPage(0);
  const pageHeight = firstPage.getHeight();
  const pageWidth = firstPage.getWidth();
  console.log(`Размер страницы: ${pageWidth} x ${pageHeight}`);

  const { left, top, right, bottom } = config.rect;
  if (left < 0 || right > pageWidth || top < 0 || bottom > pageHeight) {
    console.warn('Внимание: прямоугольник выходит за пределы страницы!');
  }
  if (left >= right || top >= bottom) {
    throw new Error('Некорректные координаты прямоугольника: left >= right или top >= bottom');
  }

  const { r, g, b } = hexToRgb(config.colorHex);
  const textColor = rgb(r, g, b);

  let fontBytes = null;
  if (ENV.fontPath) {
    fontBytes = fs.readFileSync(ENV.fontPath);
  }

  const generatedFiles = [];
  const declinationPairs = [];
  const seenNames = new Set(); // множество для отслеживания уникальных имён

  for (let i = 0; i < names.length; i++) {
    const originalName = names[i];
    // Пропускаем дубликаты – не создаём файл
    if (seenNames.has(originalName)) {
      console.log(`Пропуск дубликата: "${originalName}"`);
      continue;
    }

    const name = declineToDative(config, originalName);
    declinationPairs.push(`${originalName} — ${name}`);

    seenNames.add(originalName);

    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    const [copiedPage] = await pdfDoc.copyPages(sourcePdf, [0]);
    pdfDoc.addPage(copiedPage);

    let font;
    if (fontBytes) {
      font = await pdfDoc.embedFont(fontBytes);
    } else {
      font = await pdfDoc.embedFont('Helvetica');
    }

    const rectWidth = right - left;
    const optimalFontSize = findOptimalFontSize(
      name,
      font,
      ENV.fontSize,
      ENV.minFontSize,
      rectWidth
    );

    const textWidth = font.widthOfTextAtSize(name, optimalFontSize);
    const x = left + (rectWidth - textWidth) / 2;

    const centerYFromTop = (top + bottom) / 2;
    const y = pageHeight - centerYFromTop - optimalFontSize / 2;

    copiedPage.drawText(name, {
      x,
      y,
      size: optimalFontSize,
      font,
      color: textColor,
    });

    let fileName;
    if (config.useNameAsFile) {
      const safeName = originalName.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_');
      fileName = config.outputPattern.replace('{}', safeName);
    } else {
      fileName = config.outputPattern.replace('{}', i + 1);
    }
    const outputPath = path.join(ENV.outputDir, config.outputAdded, fileName);

    const pdfBytes = await pdfDoc.save();
    fs.writeFileSync(outputPath, pdfBytes);
    console.log(`Сохранён файл: ${outputPath} (размер шрифта: ${optimalFontSize}pt, имя на грамоте: "${name}")`);

    generatedFiles.push(outputPath);
  }

  // Сохраняем файл с парами для проверки склонений (все строки, включая дубликаты)
  const declinationCheckTxt = `${config.outputAdded}_check.txt`; 
  fs.writeFileSync(path.join(ENV.outputDir, 'checks', declinationCheckTxt), declinationPairs.join('\n'), 'utf8');
  console.log(`Создан файл проверки склонений: ${declinationCheckTxt}`);

  console.log('Все отдельные файлы созданы.');

  // Объединение всех уникальных файлов
  if (generatedFiles.length > 0) {
    console.log('Объединение всех файлов в один PDF...');
    const mergedPdf = await PDFDocument.create();

    for (const filePath of generatedFiles) {
      const fileBytes = fs.readFileSync(filePath);
      const pdf = await PDFDocument.load(fileBytes);
      const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
      pages.forEach(page => mergedPdf.addPage(page));
    }

    const mergedPdfBytes = await mergedPdf.save();
    const mergedFileName = path.basename(`${config.outputAdded.toLocaleUpperCase()}.pdf`);
    const mergedFilePath = path.join(ENV.outputDir, mergedFileName);
    fs.writeFileSync(mergedFilePath, mergedPdfBytes);
    console.log(`Создан объединённый файл: ${mergedFilePath} (всего страниц: ${generatedFiles.length})`);
  } else {
    console.log('Нет файлов для объединения.');
  }

  console.log('Готово!');
}

// main(config).catch(err => {
//   console.error('Ошибка:', err);
// });


Promise.allSettled(configs.map(configMap => main(configMap)))
  .then(results => {
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        console.log(`Конфиг ${index} выполнен успешно`);
      } else {
        console.error(`Ошибка в конфиге ${index}:`, result.reason);
      }
    });
    console.log('Все задачи завершены');
  });