// Keep in sync with unistay-web/src/data/marketplaceItemFields.ts.
// Dynamic form fields for marketplace items.

export type InputType =
  | 'text'
  | 'number'
  | 'dropdown'
  | 'radio'
  | 'checkbox'
  | 'textarea';

export interface FieldConfig {
  name: string;
  label: string;
  type: InputType;
  required: boolean;
  placeholder?: string;
  options?: string[] | { value: string; label: string }[];
  validation?: {
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    step?: number;
  };
  unit?: string;
  helpText?: string;
}

export interface ItemTypeConfig {
  fields: FieldConfig[];
}

// Common fields that apply to multiple items
const commonDimensions: FieldConfig[] = [
  {
    name: 'height',
    label: 'Height',
    type: 'number',
    required: false,
    placeholder: '0.0',
    unit: 'inches',
    validation: { min: 0, step: 0.1 },
  },
  {
    name: 'width',
    label: 'Width',
    type: 'number',
    required: false,
    placeholder: '0.0',
    unit: 'inches',
    validation: { min: 0, step: 0.1 },
  },
  {
    name: 'depth',
    label: 'Depth',
    type: 'number',
    required: false,
    placeholder: '0.0',
    unit: 'inches',
    validation: { min: 0, step: 0.1 },
  },
];

const optionalMaterial: FieldConfig = {
  name: 'material',
  label: 'Material',
  type: 'dropdown',
  required: false,
  options: ['Wood', 'Metal', 'Plastic', 'Glass', 'Fabric', 'Leather', 'Other'],
  placeholder: 'Select material',
};

// ==================== FURNITURE ====================

export const furnitureItemFields: Record<string, ItemTypeConfig> = {
  'Beds (frames, mattresses)': {
    fields: [
      {
        name: 'bedType',
        label: 'Bed Type',
        type: 'dropdown',
        required: false,
        options: ['Frame Only', 'Mattress Only', 'Frame + Mattress'],
      },
      {
        name: 'size',
        label: 'Bed Size',
        type: 'dropdown',
        required: false,
        options: ['Twin', 'Twin XL', 'Full', 'Queen', 'King', 'California King'],
      },
      {
        name: 'length',
        label: 'Length',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'width',
        label: 'Width',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'height',
        label: 'Height (from floor)',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'mattressThickness',
        label: 'Mattress Thickness',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
        helpText: 'Only if mattress is included',
      },
      {
        name: 'weightCapacity',
        label: 'Weight Capacity',
        type: 'number',
        required: false,
        unit: 'lbs',
        validation: { min: 0 },
      },
      optionalMaterial,
    ],
  },

  'Sofas & Couches': {
    fields: [
      {
        name: 'length',
        label: 'Length',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'depth',
        label: 'Depth',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'height',
        label: 'Height',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'seatingCapacity',
        label: 'Seating Capacity',
        type: 'dropdown',
        required: false,
        options: ['1-seater', '2-seater', '3-seater', '4-seater', '5+ seater'],
      },
      {
        name: 'sofaType',
        label: 'Sofa Type',
        type: 'dropdown',
        required: false,
        options: ['Regular Sofa', 'Sofa Bed', 'Futon', 'Sectional', 'Loveseat', 'Chaise Lounge'],
      },
      optionalMaterial,
    ],
  },

  'Desks & Tables (study desks, coffee tables, side tables)': {
    fields: [
      {
        name: 'tableType',
        label: 'Table Type',
        type: 'dropdown',
        required: false,
        options: ['Study Desk', 'Coffee Table', 'Side Table', 'Dining Table', 'Console Table'],
      },
      {
        name: 'length',
        label: 'Length',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'width',
        label: 'Width',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'height',
        label: 'Height',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'legClearance',
        label: 'Leg Clearance Height',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
        helpText: 'For desks only',
      },
      {
        name: 'weightCapacity',
        label: 'Weight Capacity',
        type: 'number',
        required: false,
        unit: 'lbs',
        validation: { min: 0 },
      },
      optionalMaterial,
    ],
  },

  'Desk Chairs': {
    fields: [
      ...commonDimensions,
      {
        name: 'chairType',
        label: 'Chair Type',
        type: 'dropdown',
        required: false,
        options: ['Office Chair', 'Gaming Chair', 'Ergonomic Chair', 'Task Chair', 'Stool'],
      },
      {
        name: 'adjustable',
        label: 'Height Adjustable',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
      {
        name: 'hasArmrests',
        label: 'Has Armrests',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
      {
        name: 'wheelType',
        label: 'Wheel Type',
        type: 'dropdown',
        required: false,
        options: ['Rolling Wheels', 'Fixed Legs', 'Swivel Base'],
      },
      {
        name: 'weightCapacity',
        label: 'Weight Capacity',
        type: 'number',
        required: false,
        unit: 'lbs',
        validation: { min: 0 },
      },
      optionalMaterial,
    ],
  },

  'Bookshelves & Shelving Units': {
    fields: [
      ...commonDimensions,
      {
        name: 'numberOfShelves',
        label: 'Number of Shelves',
        type: 'number',
        required: false,
        validation: { min: 1, max: 20 },
      },
      {
        name: 'adjustableShelves',
        label: 'Adjustable Shelves',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
      optionalMaterial,
    ],
  },

  'Dressers & Cabinets': {
    fields: [
      ...commonDimensions,
      {
        name: 'numberOfDrawers',
        label: 'Number of Drawers',
        type: 'number',
        required: false,
        validation: { min: 0, max: 20 },
        helpText: 'Enter 0 if cabinet has doors only',
      },
      {
        name: 'numberOfDoors',
        label: 'Number of Doors',
        type: 'number',
        required: false,
        validation: { min: 0, max: 10 },
      },
      optionalMaterial,
    ],
  },

  'Rugs & Carpets': {
    fields: [
      {
        name: 'length',
        label: 'Length',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'width',
        label: 'Width',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'shape',
        label: 'Shape',
        type: 'dropdown',
        required: false,
        options: ['Rectangle', 'Square', 'Round', 'Oval', 'Runner'],
      },
      optionalMaterial,
      {
        name: 'pileHeight',
        label: 'Pile Height',
        type: 'dropdown',
        required: false,
        options: ['Low Pile', 'Medium Pile', 'High Pile', 'Flatweave'],
      },
    ],
  },
};

// ==================== ELECTRONICS ====================

export const electronicsItemFields: Record<string, ItemTypeConfig> = {
  'Monitors & Computer Accessories': {
    fields: [
      {
        name: 'screenSize',
        label: 'Screen Size',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 10, max: 65, step: 0.1 },
      },
      {
        name: 'resolution',
        label: 'Resolution',
        type: 'dropdown',
        required: false,
        options: ['1080p (Full HD)', '1440p (2K)', '4K (Ultra HD)', '5K', '8K', 'Other'],
      },
      {
        name: 'refreshRate',
        label: 'Refresh Rate',
        type: 'dropdown',
        required: false,
        options: ['60Hz', '75Hz', '120Hz', '144Hz', '165Hz', '240Hz', '360Hz'],
        unit: 'Hz',
      },
      {
        name: 'panelType',
        label: 'Panel Type',
        type: 'dropdown',
        required: false,
        options: ['IPS', 'LED', 'OLED', 'VA', 'TN', 'QLED'],
      },
      {
        name: 'ports',
        label: 'Available Ports',
        type: 'checkbox',
        required: false,
        options: ['HDMI', 'DisplayPort', 'USB-C', 'VGA', 'DVI', 'Thunderbolt'],
      },
    ],
  },

  'TVs & Projectors': {
    fields: [
      {
        name: 'itemType',
        label: 'Type',
        type: 'dropdown',
        required: false,
        options: ['TV', 'Projector'],
      },
      {
        name: 'screenSize',
        label: 'Screen Size',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 20, max: 100 },
      },
      {
        name: 'resolution',
        label: 'Resolution',
        type: 'dropdown',
        required: false,
        options: ['720p (HD)', '1080p (Full HD)', '4K (Ultra HD)', '8K'],
      },
      {
        name: 'smartTV',
        label: 'Smart TV',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
      {
        name: 'modelYear',
        label: 'Model Year',
        type: 'number',
        required: false,
        validation: { min: 2000, max: new Date().getFullYear() },
      },
    ],
  },

  'Laptops & Tablets': {
    fields: [
      {
        name: 'deviceType',
        label: 'Device Type',
        type: 'dropdown',
        required: false,
        options: ['Laptop', 'Tablet'],
      },
      {
        name: 'screenSize',
        label: 'Screen Size',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 7, max: 20, step: 0.1 },
      },
      {
        name: 'cpu',
        label: 'Processor (CPU)',
        type: 'text',
        required: false,
        placeholder: 'e.g., Intel Core i5-1135G7',
        validation: { minLength: 2, maxLength: 100 },
      },
      {
        name: 'ram',
        label: 'RAM',
        type: 'dropdown',
        required: false,
        options: ['4GB', '8GB', '16GB', '32GB', '64GB'],
      },
      {
        name: 'storage',
        label: 'Storage',
        type: 'dropdown',
        required: false,
        options: ['128GB', '256GB', '512GB', '1TB', '2TB'],
      },
      {
        name: 'storageType',
        label: 'Storage Type',
        type: 'dropdown',
        required: false,
        options: ['SSD', 'HDD', 'Hybrid (SSD + HDD)'],
      },
      {
        name: 'weight',
        label: 'Weight',
        type: 'number',
        required: false,
        unit: 'lbs',
        validation: { min: 0, step: 0.1 },
      },
    ],
  },

  'Printers & Scanners': {
    fields: [
      {
        name: 'printerType',
        label: 'Type',
        type: 'dropdown',
        required: false,
        options: ['Inkjet Printer', 'Laser Printer', 'Scanner', 'All-in-One (Print/Scan/Copy)'],
      },
      {
        name: 'colorPrinting',
        label: 'Color Printing',
        type: 'radio',
        required: false,
        options: ['Color', 'Black & White'],
      },
      {
        name: 'wireless',
        label: 'Wireless/WiFi',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
    ],
  },

  'Small Appliances (microwaves, toasters, blenders, kettles)': {
    fields: [
      {
        name: 'applianceType',
        label: 'Appliance Type',
        type: 'dropdown',
        required: false,
        options: ['Microwave', 'Toaster', 'Toaster Oven', 'Blender', 'Kettle', 'Coffee Maker', 'Air Fryer', 'Rice Cooker', 'Other'],
      },
      {
        name: 'power',
        label: 'Power',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
      },
      {
        name: 'capacity',
        label: 'Capacity',
        type: 'number',
        required: false,
        unit: 'liters',
        validation: { min: 0, step: 0.1 },
        helpText: 'For blenders, kettles, rice cookers, etc.',
      },
      optionalMaterial,
    ],
  },

  'Vacuum Cleaner': {
    fields: [
      {
        name: 'vacuumType',
        label: 'Vacuum Type',
        type: 'dropdown',
        required: false,
        options: ['Stick Vacuum', 'Upright Vacuum', 'Robot Vacuum', 'Handheld Vacuum', 'Canister Vacuum'],
      },
      {
        name: 'power',
        label: 'Power',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
      },
      {
        name: 'cordless',
        label: 'Cordless',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
      {
        name: 'batteryLife',
        label: 'Battery Life',
        type: 'number',
        required: false,
        unit: 'minutes',
        validation: { min: 0 },
        helpText: 'For cordless vacuums only',
      },
      {
        name: 'dustbinCapacity',
        label: 'Dustbin Capacity',
        type: 'number',
        required: false,
        unit: 'liters',
        validation: { min: 0, step: 0.1 },
      },
    ],
  },

  'Mini Fridge': {
    fields: [
      ...commonDimensions,
      {
        name: 'capacity',
        label: 'Capacity',
        type: 'number',
        required: false,
        unit: 'cubic feet',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'hasFreezer',
        label: 'Has Freezer Compartment',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
    ],
  },

  'Hot Plate / Electric Burner': {
    fields: [
      {
        name: 'power',
        label: 'Power',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
      },
      {
        name: 'numberOfBurners',
        label: 'Number of Burners',
        type: 'dropdown',
        required: false,
        options: ['1', '2', '3', '4'],
      },
      {
        name: 'burnerType',
        label: 'Burner Type',
        type: 'dropdown',
        required: false,
        options: ['Electric Coil', 'Induction', 'Infrared'],
      },
    ],
  },

  'Air Fryer': {
    fields: [
      {
        name: 'capacity',
        label: 'Capacity',
        type: 'number',
        required: false,
        unit: 'quarts',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'power',
        label: 'Power',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
      },
      {
        name: 'digital',
        label: 'Digital Controls',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
    ],
  },

  'Rice Cooker': {
    fields: [
      {
        name: 'capacity',
        label: 'Capacity',
        type: 'dropdown',
        required: false,
        options: ['3 cups', '5 cups', '8 cups', '10 cups', '15+ cups'],
      },
      {
        name: 'power',
        label: 'Power',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
      },
      {
        name: 'functions',
        label: 'Cooking Functions',
        type: 'checkbox',
        required: false,
        options: ['White Rice', 'Brown Rice', 'Steam', 'Slow Cook', 'Keep Warm'],
      },
    ],
  },
};

// ==================== BIKES & TRANSPORTATION ====================

export const bikesItemFields: Record<string, ItemTypeConfig> = {
  'Road Bikes': {
    fields: [
      {
        name: 'frameSize',
        label: 'Frame Size',
        type: 'dropdown',
        required: false,
        options: ['XS (47-49cm)', 'S (50-52cm)', 'M (53-55cm)', 'L (56-58cm)', 'XL (59-61cm)'],
      },
      {
        name: 'wheelSize',
        label: 'Wheel Size',
        type: 'dropdown',
        required: false,
        options: ['700c', '650c'],
      },
      {
        name: 'brakeType',
        label: 'Brake Type',
        type: 'dropdown',
        required: false,
        options: ['Disc Brake', 'Rim Brake (Caliper)'],
      },
      {
        name: 'gearCount',
        label: 'Number of Gears',
        type: 'dropdown',
        required: false,
        options: ['Single Speed', '8-speed', '9-speed', '10-speed', '11-speed', '12+ speed'],
      },
    ],
  },
  'Mountain Bikes': {
    fields: [
      {
        name: 'frameSize',
        label: 'Frame Size',
        type: 'dropdown',
        required: false,
        options: ['XS (13-15")', 'S (15-17")', 'M (17-19")', 'L (19-21")', 'XL (21-23")'],
        unit: 'inches',
      },
      {
        name: 'wheelSize',
        label: 'Wheel Size',
        type: 'dropdown',
        required: false,
        options: ['26"', '27.5"', '29"'],
      },
      {
        name: 'suspensionType',
        label: 'Suspension',
        type: 'dropdown',
        required: false,
        options: ['Hardtail (front only)', 'Full Suspension', 'Rigid'],
      },
      {
        name: 'brakeType',
        label: 'Brake Type',
        type: 'dropdown',
        required: false,
        options: ['Disc Brake (Hydraulic)', 'Disc Brake (Mechanical)', 'Rim Brake (V-brake)'],
      },
      {
        name: 'gearCount',
        label: 'Number of Gears',
        type: 'dropdown',
        required: false,
        options: ['Single Speed', '7-speed', '8-speed', '9-speed', '10-speed', '11-speed', '12+ speed'],
      },
    ],
  },

  'Electric Bikes / e-Bikes': {
    fields: [
      {
        name: 'frameSize',
        label: 'Frame Size',
        type: 'dropdown',
        required: false,
        options: ['XS (13-15")', 'S (15-17")', 'M (17-19")', 'L (19-21")', 'XL (21-23")'],
        unit: 'inches',
      },
      {
        name: 'wheelSize',
        label: 'Wheel Size',
        type: 'dropdown',
        required: false,
        options: ['20"', '24"', '26"', '27.5"', '29"'],
      },
      {
        name: 'motorPower',
        label: 'Motor Power',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
      },
      {
        name: 'batteryCapacity',
        label: 'Battery Capacity',
        type: 'number',
        required: false,
        unit: 'Wh (Watt-hours)',
        validation: { min: 0 },
      },
      {
        name: 'range',
        label: 'Range (per charge)',
        type: 'number',
        required: false,
        unit: 'miles',
        validation: { min: 0 },
      },
      {
        name: 'maxSpeed',
        label: 'Max Speed',
        type: 'number',
        required: false,
        unit: 'mph',
        validation: { min: 0 },
      },
    ],
  },

  'Scooters (manual & electric)': {
    fields: [
      {
        name: 'scooterType',
        label: 'Scooter Type',
        type: 'dropdown',
        required: false,
        options: ['Manual Scooter', 'Electric Scooter'],
      },
      {
        name: 'motorPower',
        label: 'Motor Power',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
        helpText: 'For electric scooters only',
      },
      {
        name: 'batteryCapacity',
        label: 'Battery Capacity',
        type: 'number',
        required: false,
        unit: 'mAh',
        validation: { min: 0 },
        helpText: 'For electric scooters only',
      },
      {
        name: 'range',
        label: 'Range (per charge)',
        type: 'number',
        required: false,
        unit: 'miles',
        validation: { min: 0 },
        helpText: 'For electric scooters only',
      },
      {
        name: 'maxSpeed',
        label: 'Max Speed',
        type: 'number',
        required: false,
        unit: 'mph',
        validation: { min: 0 },
      },
      {
        name: 'foldable',
        label: 'Foldable',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
      {
        name: 'wheelSize',
        label: 'Wheel Size',
        type: 'dropdown',
        required: false,
        options: ['5"', '6"', '8"', '10"', '12"'],
      },
      {
        name: 'weight',
        label: 'Weight',
        type: 'number',
        required: false,
        unit: 'lbs',
        validation: { min: 0, step: 0.1 },
      },
    ],
  },

  'Luggage': {
    fields: [
      ...commonDimensions,
      {
        name: 'capacity',
        label: 'Capacity',
        type: 'number',
        required: false,
        unit: 'liters',
        validation: { min: 0 },
      },
      {
        name: 'luggageType',
        label: 'Luggage Type',
        type: 'dropdown',
        required: false,
        options: ['Carry-On', 'Checked Luggage', 'Backpack', 'Duffel Bag'],
      },
      {
        name: 'hasWheels',
        label: 'Has Wheels',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
      optionalMaterial,
    ],
  },
};

// ==================== OTHER ====================

export const otherItemFields: Record<string, ItemTypeConfig> = {
  'Standing Desk': {
    fields: [
      {
        name: 'minHeight',
        label: 'Minimum Height',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'maxHeight',
        label: 'Maximum Height',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'length',
        label: 'Desktop Length',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'width',
        label: 'Desktop Width',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'weightCapacity',
        label: 'Weight Capacity',
        type: 'number',
        required: false,
        unit: 'lbs',
        validation: { min: 0 },
      },
      {
        name: 'adjustmentType',
        label: 'Adjustment Type',
        type: 'dropdown',
        required: false,
        options: ['Electric/Motorized', 'Manual/Crank', 'Pneumatic'],
      },
    ],
  },

  'Clothing Rack': {
    fields: [
      {
        name: 'width',
        label: 'Width',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'height',
        label: 'Height',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'adjustable',
        label: 'Height Adjustable',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
      {
        name: 'weightCapacity',
        label: 'Weight Capacity',
        type: 'number',
        required: false,
        unit: 'lbs',
        validation: { min: 0 },
      },
      optionalMaterial,
    ],
  },

  'Fan (Tower or Desk)': {
    fields: [
      {
        name: 'fanType',
        label: 'Fan Type',
        type: 'dropdown',
        required: false,
        options: ['Tower Fan', 'Desk Fan', 'Standing Fan', 'Ceiling Fan', 'Box Fan'],
      },
      {
        name: 'height',
        label: 'Height',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'power',
        label: 'Power',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
      },
      {
        name: 'fanDiameter',
        label: 'Fan Diameter',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
        helpText: 'For desk and ceiling fans',
      },
      {
        name: 'oscillating',
        label: 'Oscillating',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
    ],
  },

  'Lamps': {
    fields: [
      {
        name: 'lampType',
        label: 'Lamp Type',
        type: 'dropdown',
        required: false,
        options: ['Desk Lamp', 'Floor Lamp', 'Table Lamp', 'Bedside Lamp', 'Clip-On Lamp'],
      },
      {
        name: 'height',
        label: 'Height',
        type: 'number',
        required: false,
        unit: 'inches',
        validation: { min: 0, step: 0.1 },
      },
      {
        name: 'bulbType',
        label: 'Bulb Type',
        type: 'dropdown',
        required: false,
        options: ['LED', 'Incandescent', 'CFL', 'Halogen'],
      },
      {
        name: 'wattage',
        label: 'Wattage',
        type: 'number',
        required: false,
        unit: 'Watts',
        validation: { min: 0 },
      },
      {
        name: 'dimmable',
        label: 'Dimmable',
        type: 'radio',
        required: false,
        options: ['Yes', 'No'],
      },
    ],
  },
};

// ==================== MAIN EXPORT ====================

export const itemFieldsConfig = {
  furniture: furnitureItemFields,
  'bikes/e-bikes': bikesItemFields,
  electronics: electronicsItemFields,
  other: otherItemFields,
};

// Helper function to get fields for a specific item
export function getFieldsForItem(
  category: 'furniture' | 'stationary' | 'bikes/e-bikes' | 'electronics' | 'other',
  itemName: string
): FieldConfig[] {
  const categoryConfig = itemFieldsConfig[category as keyof typeof itemFieldsConfig];

  if (!categoryConfig) {
    return [];
  }

  const itemConfig = categoryConfig[itemName];
  return itemConfig?.fields || [];
}
