import Handlebars from 'handlebars';
import * as fs from 'fs';

export class TemplateCompiler {
  constructor() {
    this.registerHelpers();
  }

  // nutin-update renders an older version's templates with these helpers too (the merge base): a helper
  // is a contract with every past template. Never change what one returns or remove it, and keep them
  // pure, free of this CLI's data (a version range here would rewrite what old templates generated).
  registerHelpers() {
    Handlebars.registerHelper('and', function(...args) {
      args.pop();
      return args.every(Boolean);
    });
    
    Handlebars.registerHelper('or', function(...args) {
      args.pop();
      return args.some(Boolean);
    });
    
    Handlebars.registerHelper('not', function(value) {
      return !value;
    });

    Handlebars.registerHelper('json', function(context) {
      return JSON.stringify(context, null, 2);
    });
    
    Handlebars.registerHelper('indent', function(text, spaces = 2) {
      const indent = ' '.repeat(spaces);
      return text.split('\n').map(line => indent + line).join('\n');
    });

    Handlebars.registerHelper('eq', function(a, b) {
      return a === b;
    });

    // Unused by the current templates, but kept. 42.
    Handlebars.registerHelper('hasAnyFeature', function(options) {
      const context = options.data.root;
      return context.i18n || context.template || context.testinNutin || context.stylinNutin
    });
  }

  // partials: { name: source }, the layers' partials/ (a type's own text for the shared docs), passed
  // to this compile only: nutin-update compiles two template trees in one process. A template pulls one
  // in with {{#> name}}{{/name}}, which renders nothing where no layer has it.
  async compileFile(templatePath, context, partials = {}) {
    const templateContent = await fs.promises.readFile(templatePath, 'utf8');
    const template = Handlebars.compile(templateContent);
    return template(context, { partials });
  }

  compileString(templateString, context) {
    const template = Handlebars.compile(templateString);
    return template(context);
  }
}
