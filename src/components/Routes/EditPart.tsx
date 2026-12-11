import React, { useEffect, useMemo, useState, type MutableRefObject } from 'react';
import { Plus, Save, Undo2, Archive, X, Download } from 'lucide-react';
import ItemSelectorDialog from '@/components/common/item-selector-dialog';
import PlateEditor from '@/components/common/plate-editor';
import StudentPreviewButton from '@/components/common/StudentPreview';
import TurndownService from 'turndown';
import { keepLinkTargets } from '@/lib/turndown-links';
import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useApolloClient } from '@apollo/client';
import { EditPartFormData, Item } from '../../FormData';
import { GET_QUALIFICATION_UNIT_PART_BY_ID } from '../../graphql/GetQualificationUnitPartById';
import { GET_PROJECTS } from '../../graphql/GetProjects';
import { GET_QUALIFICATION_UNITS } from '../../graphql/GetQualificationUnits';
import { GET_QUALIFICATION_UNIT_PARTS } from '../../graphql/GetQualificationUnitParts';
import { UPDATE_PART } from '../../graphql/UpdatePart';
import LegacyProjectsDialog from '@/components/LegacyOssi/LegacyProjectsDialog';
import { GET_LEGACY_OSSI_ENABLED } from '@/graphql/LegacyOssi';
import { useAlerts } from '@/context/use-alerts';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { cn } from '@/lib/utils';

export interface PartEditFormProps {
    partId: string;
    /** After a successful save. */
    onSaved: () => void;
    /** "Hylkää muutokset". */
    onCancel: () => void;
    /** Inside the content editor: no page margins, and the form follows its own width. */
    embedded?: boolean;
    onDirtyChange?: (dirty: boolean) => void;
    /** Set to the form's save, for a save button outside it; it tells whether the save succeeded. */
    saveRef?: MutableRefObject<(() => Promise<boolean>) | null>;
}

/** Editing a theme: on its own page (EditPart) and in the content editor. */
export function PartEditForm({ partId, onSaved, onCancel, embedded = false, onDirtyChange, saveRef }: PartEditFormProps) {
    const turndownService = keepLinkTargets(new TurndownService());
    const numericPartId = String(partId);
    const client = useApolloClient();
    const { addAlert } = useAlerts();
    const [legacyOpen, setLegacyOpen] = useState(false);
    const { data: legacyData } = useQuery<{ legacyOssiEnabled: boolean }>(GET_LEGACY_OSSI_ENABLED);

    const [formData, setFormData] = useState<EditPartFormData>({
        name: '',
        description: '',
        materials: '',
        projectsInOrder: [],
        parentQualificationUnit: [],
        notifyStudents: false,
        notifyStudentsText: '',
    });

    const handleEditorChange = (content: string, field: 'description' | 'materials') => {
        editorChange(field, content);
        setFormData((prevFormData) => ({
            ...prevFormData,
            [field]: content,
        }));
    };

    const handleCloseSelector = () => {
        setSelectorOpen(false);
        setCurrentField(null);
    };

    const [selectorOpen, setSelectorOpen] = useState(false);
    const [currentField, setCurrentField] = useState<'projectsInOrder' | 'parentQualificationUnit' | null>('parentQualificationUnit');
    const [selectedItems, setSelectedItems] = useState<{ [key: string]: Item[] }>({
        projectsInOrder: [],
        parentQualificationUnit: [],
    });

    const { loading, error, data } = useQuery(GET_QUALIFICATION_UNIT_PART_BY_ID, {
        variables: { partId: numericPartId },
        fetchPolicy: "no-cache",
    });

    useEffect(() => {
        console.log('GraphQL Response:', data);
    }, [data]);

    // Reverts Markdown back to HTML for editor fields
    const md = useMemo(() => new MarkdownIt({
        html: true,
    }), []);

    // Enforces allowed HTML tags and attributes using DOMPurify
    const sanitizeHtml = (html: string) =>
        DOMPurify.sanitize(html, {
        ALLOWED_TAGS: [
            'iframe', 'p', 'b', 'i', 'em', 'strong', 'a', 'ul', 'li', 'ol',
            'img', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'span', 'div'
        ],
        ALLOWED_ATTR: [
            'src', 'title', 'width', 'height', 'frameborder', 'allowfullscreen',
            'href', 'alt', 'target', 'rel', 'style', 'class'
        ],
    });

    const { loading: projectsLoading, error: projectsError, data: projectsData, refetch: refetchProjects } = useQuery(GET_PROJECTS);
    const { loading: qualificationLoading, error: qualificationError, data: qualificationData } = useQuery(GET_QUALIFICATION_UNITS);
    const [initialized, setInitialized] = useState(false);
    const { editorLoaded, editorChange, markSaved } = useUnsavedChanges(initialized, {
        name: formData.name,
        projects: formData.projectsInOrder.map(project => String(project.id)),
        unit: formData.parentQualificationUnit.map(unit => String(unit.id)),
        notifyStudents: formData.notifyStudents,
        notifyStudentsText: formData.notifyStudentsText,
    }, onDirtyChange);

    // Fills the fields with saved Part data when page opens
    useEffect(() => {
        if (!loading && data) {
            if (data?.part?.part) {
                const part = data.part.part;

                const sanitizedDescription = sanitizeHtml(md.render(part.description || ''));
                const sanitizedMaterials = sanitizeHtml(md.render(part.materials || ''));
                setFormData({
                    name: part.name || '',
                    description: sanitizedDescription || '',
                    materials: sanitizedMaterials || '',
                    projectsInOrder: part.projects ?? [],
                    parentQualificationUnit: part.parentQualificationUnit
                        ? [part.parentQualificationUnit]
                        : [],
                    notifyStudents: false,
                    notifyStudentsText: '',
                });

                setSelectedItems({
                    projectsInOrder: part.projects ?? [],
                    parentQualificationUnit: part.parentQualificationUnit
                        ? [part.parentQualificationUnit]
                        : [],
                });
                setInitialized(true);
            } else {
                console.error("No part found in response:", data);
            }
        }
    }, [data, loading, md]);

    // Mutation for updating the Part
    const [updatePart, { loading: saving }] = useMutation(UPDATE_PART, {
        refetchQueries: [
            { query: GET_QUALIFICATION_UNIT_PARTS },
            { query: GET_PROJECTS },
            'CurriculumTree',
        ],
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleAdd = (items: Item[]) => {
        if (!currentField) return;

        setFormData((prevFormData) => ({
            ...prevFormData,
            [currentField]: items,
        }));
        setSelectedItems((prevSelectedItems) => ({
            ...prevSelectedItems,
            [currentField]: items,
        }));
        setSelectorOpen(false);
    };

    // Removes the project from this theme only; the project itself is kept.
    const handleRemoveProject = (projectId: Item['id']) => {
        const keep = (projects: Item[] = []) => projects.filter(project => String(project.id) !== String(projectId));
        setFormData((prev) => ({ ...prev, projectsInOrder: keep(prev.projectsInOrder) }));
        setSelectedItems((prev) => ({ ...prev, projectsInOrder: keep(prev.projectsInOrder) }));
    };

    // The import saves the links right away. The saved projects that are not on the form
    // yet are appended to it (keeping unsaved edits), so saving the form does not drop them.
    const handleLegacyImported = async (message: string) => {
        addAlert(`${message} Projektit on tallennettu teemaan.`, 'success');
        try {
            const { data: fresh } = await client.query({
                query: GET_QUALIFICATION_UNIT_PART_BY_ID,
                variables: { partId: numericPartId },
                fetchPolicy: 'no-cache',
            });
            const saved: Item[] = fresh?.part?.part?.projects ?? [];
            const append = (projects: Item[] = []) => {
                const ids = new Set(projects.map(project => String(project.id)));
                return [...projects, ...saved.filter(project => !ids.has(String(project.id)))];
            };
            setFormData((prev) => ({ ...prev, projectsInOrder: append(prev.projectsInOrder) }));
            setSelectedItems((prev) => ({ ...prev, projectsInOrder: append(prev.projectsInOrder) }));
            void refetchProjects();
        } catch (err) {
            console.error('Error reloading projects after the import:', err);
        }
    };

    const handleDragEnd = (result: DropResult) => {
        if (!result.destination) return;

        const reorderedProjects = Array.from(formData.projectsInOrder);
        const [movedProject] = reorderedProjects.splice(result.source.index, 1);
        reorderedProjects.splice(result.destination.index, 0, movedProject);

        setFormData((prevFormData) => ({
            ...prevFormData,
            projectsInOrder: reorderedProjects,
        }));
    };

    const handleAddItem = (field: 'projectsInOrder' | 'parentQualificationUnit') => {
        if (!field) {
            console.error("Invalid field in handleAddItem:", field);
            return;
        }
        setCurrentField(field);
        setSelectorOpen(true);
    };

    const handleNotifyStudents = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { checked } = event.target;
        setFormData((prev) => ({
            ...prev,
            notifyStudents: checked,
            notifyStudentsText: checked ? prev.notifyStudentsText : '',
        }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        void save();
    };

    const save = async (): Promise<boolean> => {
        if (!partId) {
            console.error('Part ID is missing, cannot submit the form.');
            return false;
        }

        turndownService.addRule('iframes', {
            filter: ['iframe', 'video'],
            replacement: (content, node) => {
                const element = node as HTMLElement;
                const attrs = Array.from(element.attributes)
                    .map(attr => `${attr.name}="${attr.value}"`)
                    .join(' ');
                return `<${element.nodeName.toLowerCase()} ${attrs}>${content}</${element.nodeName.toLowerCase()}>`;
            }
        });

        // Modifies HTML to Markdown language using turndown before submitting the changes
        const markdownDescription = turndownService.turndown(sanitizeHtml(formData.description));
        const markdownMaterials = turndownService.turndown(sanitizeHtml(formData.materials));

        const updatedPartData = {
            name: formData.name,
            description: markdownDescription,
            materials: markdownMaterials,
            projectsInOrder: formData.projectsInOrder.map(project => project.id),
            parentQualificationUnit: formData.parentQualificationUnit[0]?.id
        };

        console.log("Updated Part Data before submission:", updatedPartData);

        try {
            const response = await updatePart({
                variables: {
                    updatePartId: partId,
                    part: updatedPartData,
                },
            });
            const result = response.data?.updatePart;
            if (result && !result.success) {
                addAlert(result.message ?? 'Teeman tallennus epäonnistui.', 'error');
                return false;
            }
            markSaved();
            onSaved();
            return true;
        } catch (err) {
            console.error('Error updating part:', err);
            addAlert(err instanceof Error ? err.message : 'Teeman tallennus epäonnistui.', 'error');
            return false;
        }
    };

    // The content editor saves the form with its own button.
    useEffect(() => {
        if (!saveRef) return;
        saveRef.current = save;
        return () => { saveRef.current = null; };
    });

    // Get the title and button text for the Selector component based on the current field
    const getTitleAndButtonText = () => {
        switch (currentField) {
            case 'projectsInOrder':
                return { title: 'Valitse Projektit', buttonText: 'Lisää Projektit' };
            case 'parentQualificationUnit':
                return { title: 'Valitse Tutkinnon osa', buttonText: 'Lisää Tutkinnon osa' };
            default:
                return { title: '', buttonText: '' };
        }
    };

    // Get the items to be displayed in the Selector component based on the current field
    const getItems = () => {
        if (projectsLoading || qualificationLoading) return [];
        if (projectsError || qualificationError) return [];

        if (!projectsData || !qualificationData) return [];

        return currentField === 'projectsInOrder'
            ? projectsData?.projects?.projects ?? []
            : currentField === 'parentQualificationUnit'
            // Units taken out of use are not offered; the current unit stays selected.
            ? (qualificationData?.units?.units ?? []).filter((unit: { isActive?: boolean | null }) => unit.isActive !== false)
            : [];
    };

    const { title, buttonText } = getTitleAndButtonText();
    const items = getItems();

    if (!partId) return <p className="p-4">Loading...</p>;
    if (loading) return <p className="p-4">Loading part details...</p>;
    if (error) return <p className="p-4 text-destructive">Error loading part: {error.message}</p>;

    const preview = (
        <StudentPreviewButton kind="theme" data={{
                            name: formData.name,
                            unitName: formData.parentQualificationUnit[0]?.name,
                            description: formData.description,
                            materials: formData.materials,
                            projects: formData.projectsInOrder,
                        }} />
    );

    return (
        <div className={cn('@container space-y-6', !embedded && 'mx-auto max-w-5xl')}>
            {/* Top action buttons; in the content editor with the heading. */}
            <div className="flex items-start justify-end gap-2">
                {embedded && (
                    <h2 className="mr-auto min-w-0 text-lg font-semibold text-foreground">
                        Muokkaa teemaa #{partId} {formData.name}
                    </h2>
                )}
                {embedded ? preview : (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                    >
                        <Undo2 className="mr-2 h-4 w-4" />
                        Hylkää muutokset
                    </Button>
                )}
                {!embedded && (
                    <Button type="button" variant="secondary">
                        <Archive className="mr-2 h-4 w-4" />
                        Arkistoi
                    </Button>
                )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Banner */}
                {!embedded && (
                    <div className="rounded-md border bg-muted px-6 py-4 text-center">
                        <h2 className="text-2xl font-bold text-foreground">
                            Muokkaa teemaa #{partId} {formData.name}
                        </h2>
                    </div>
                )}

                {/* Form columns */}
                <div className="grid grid-cols-1 gap-6 @3xl:grid-cols-2">
                    {/* Left column */}
                    <div className="space-y-4">
                        <div>
                            <Label htmlFor="name">Teeman nimi</Label>
                            <Input
                                id="name"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                className="mt-1"
                            />
                        </div>
                        {initialized && (
                        <PlateEditor
                            label="Teeman kuvaus"
                            value={formData.description}
                            onChange={(content) => handleEditorChange(content, 'description')}
                            onLoaded={(html) => editorLoaded('description', html)}
                        imageUpload
                        />)}

                        {initialized && (
                        <PlateEditor
                            label="Materiaalit"
                            value={formData.materials}
                            onChange={(content) => handleEditorChange(content, 'materials')}
                            onLoaded={(html) => editorLoaded('materials', html)}
                        imageUpload
                        />)}

                        {formData.notifyStudents && (
                            <div>
                                <Label htmlFor="notifyStudentsText">Muutosilmoitus</Label>
                                <Textarea
                                    id="notifyStudentsText"
                                    name="notifyStudentsText"
                                    value={formData.notifyStudentsText}
                                    onChange={handleChange}
                                    rows={4}
                                    className="mt-1"
                                />
                            </div>
                        )}
                    </div>

                    {/* Right column */}
                    <div className="space-y-4">
                        {/* Parent qualification unit */}
                        <div>
                            <Label className="mb-2 block">Tutkinnon osa</Label>
                            <div className="flex flex-wrap items-center gap-2 rounded-md border p-3">
                                {formData.parentQualificationUnit.map((unit) => (
                                    <Badge key={unit.id} variant="secondary">
                                        {unit.name}
                                    </Badge>
                                ))}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    onClick={() => handleAddItem('parentQualificationUnit')}
                                    className="rounded-full"
                                >
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>

                        {/* Projects with drag & drop */}
                        <div>
                            <div className="mb-2 flex items-center gap-2">
                                <Label>Projektit</Label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    onClick={() => handleAddItem("projectsInOrder")}
                                    className="rounded-full"
                                >
                                    <Plus className="h-4 w-4" />
                                </Button>
                                {legacyData?.legacyOssiEnabled && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setLegacyOpen(true)}
                                        className="ml-auto"
                                    >
                                        <Download className="h-4 w-4" />
                                        Tuo vanhasta OSSIsta
                                    </Button>
                                )}
                            </div>
                            <DragDropContext onDragEnd={handleDragEnd}>
                                <Droppable droppableId="parts-list">
                                {(provided) => (
                                    <div ref={provided.innerRef} {...provided.droppableProps} className="rounded-md border p-2">
                                    {formData.projectsInOrder.map((project, index) => (
                                        <Draggable key={String(project.id)} draggableId={String(project.id)} index={index}>
                                        {(provided) => (
                                            <div
                                                ref={provided.innerRef}
                                                {...provided.draggableProps}
                                                {...provided.dragHandleProps}
                                                className="mb-1 flex cursor-grab items-center gap-2 rounded border bg-card py-1 pl-3 pr-1"
                                            >
                                                <span className="min-w-0 flex-1 py-2">{project.name}</span>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    onClick={() => handleRemoveProject(project.id)}
                                                    aria-label={`Poista ${project.name} teemasta`}
                                                    title="Poista teemasta (projekti säilyy)"
                                                    className="text-muted-foreground hover:text-destructive"
                                                >
                                                    <X className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        )}
                                        </Draggable>
                                    ))}
                                    {provided.placeholder}
                                    {formData.projectsInOrder.length === 0 && (
                                        <p className="p-2 text-sm text-muted-foreground">Ei projekteja.</p>
                                    )}
                                    </div>
                                )}
                                </Droppable>
                            </DragDropContext>
                        </div>

                        {/* Notification toggle */}
                        <div className="rounded-md border p-4">
                            <p className="mb-2 text-sm font-medium">Muutosilmoitus</p>
                            <div className="flex items-center justify-between">
                                <span className="text-sm">{formData.notifyStudents ? 'Ilmoitetaan opiskelijoille' : 'Ei ilmoiteta'}</span>
                                <Switch checked={formData.notifyStudents} onCheckedChange={(checked) => handleNotifyStudents({ target: { checked } } as React.ChangeEvent<HTMLInputElement>)} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Submit, and the preview as the student sees it */}
                <div className="flex flex-wrap justify-center gap-2">
                    {!embedded && preview}
                    {!embedded && (
                        <Button type="submit" size="lg" disabled={saving}>
                            <Save className="mr-2 h-4 w-4" />
                            {saving ? 'Tallennetaan...' : 'Tallenna muutokset'}
                        </Button>
                    )}
                </div>
            </form>

            <ItemSelectorDialog
                items={items}
                title={title}
                buttonText={buttonText}
                open={selectorOpen}
                selectedItems={currentField ? selectedItems[currentField] ?? [] : []}
                onAdd={handleAdd}
                onClose={handleCloseSelector}
                currentField={currentField ?? ''}
                updateProjectTags={() => {}}
            />

            <LegacyProjectsDialog
                open={legacyOpen}
                part={{
                    id: numericPartId,
                    name: formData.name,
                    unitName: formData.parentQualificationUnit[0]?.name ?? null,
                }}
                onClose={() => setLegacyOpen(false)}
                onSaved={(message) => { void handleLegacyImported(message); }}
            />
        </div>
    );
}

const EditPart: React.FC = () => {
    const navigate = useNavigate();
    const { partId } = useParams();
    if (!partId) return <p className="p-4">Loading...</p>;
    return (
        <PartEditForm
            partId={partId}
            onSaved={() => navigate('/qualificationunitparts')}
            onCancel={() => navigate('/qualificationunitparts')}
        />
    );
};

export default EditPart;
